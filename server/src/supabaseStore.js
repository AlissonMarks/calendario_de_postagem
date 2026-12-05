import { createClient } from '@supabase/supabase-js';

const BUCKET = 'previews';

function normalizeClient(row) {
  return {
    id: row.id, name: row.name, color: row.color, initials: row.initials,
    active: row.active, createdAt: row.created_at
  };
}

function basePost(row) {
  return {
    id: row.id, clientId: row.client_id, title: row.title,
    scheduledDate: row.scheduled_date, scheduledTime: row.scheduled_time?.slice(0, 5),
    channel: row.channel, format: row.format, status: row.status,
    caption: row.caption ?? '', priority: row.priority,
    createdAt: row.created_at, updatedAt: row.updated_at, versions: []
  };
}

export function createSupabaseStore(url, serviceRoleKey) {
  const supabase = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });

  function failIfError({ data, error }) {
    if (error) throw error;
    return data;
  }

  async function hydrateVersions(rows = []) {
    return Promise.all([...rows]
      .sort((a, b) => a.number - b.number)
      .map(async (version) => {
        let previewUrl = version.preview_url;
        if (version.preview_path) {
          const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(version.preview_path, 3600);
          if (!error) previewUrl = data.signedUrl;
        }
        return {
          id: version.id, number: version.number, label: version.label,
          note: version.note ?? '', previewUrl, createdAt: version.created_at
        };
      }));
  }

  async function normalizePost(row) {
    return { ...basePost(row), versions: await hydrateVersions(row.versions) };
  }

  return {
    async authenticate(accessToken) {
      const { data, error } = await supabase.auth.getUser(accessToken);
      if (error || !data.user) return null;
      return data.user;
    },

    async getClients(userId) {
      const data = failIfError(await supabase.from('clients').select('*').eq('user_id', userId).order('name'));
      return data.map(normalizeClient);
    },

    async createClient(userId, client) {
      const row = failIfError(await supabase.from('clients').insert({
        id: client.id, user_id: userId, name: client.name, color: client.color,
        initials: client.initials, active: client.active
      }).select().single());
      return normalizeClient(row);
    },

    async getPosts(userId, month) {
      let query = supabase.from('posts').select('*, versions(*)').eq('user_id', userId).order('scheduled_date');
      if (month) {
        const [year, monthNumber] = month.split('-').map(Number);
        const next = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);
        query = query.gte('scheduled_date', `${month}-01`).lt('scheduled_date', next);
      }
      const rows = failIfError(await query);
      return Promise.all(rows.map(normalizePost));
    },

    async getPost(userId, id) {
      const row = failIfError(await supabase.from('posts').select('*, versions(*)')
        .eq('user_id', userId).eq('id', id).maybeSingle());
      return row ? normalizePost(row) : null;
    },

    async createPost(userId, post) {
      const row = failIfError(await supabase.from('posts').insert({
        id: post.id, user_id: userId, client_id: post.clientId, title: post.title,
        scheduled_date: post.scheduledDate, scheduled_time: post.scheduledTime,
        channel: post.channel, format: post.format, status: post.status,
        caption: post.caption, priority: post.priority
      }).select('*, versions(*)').single());
      return normalizePost(row);
    },

    async updatePost(userId, id, changes) {
      const mapping = { clientId: 'client_id', scheduledDate: 'scheduled_date', scheduledTime: 'scheduled_time' };
      const payload = Object.fromEntries(Object.entries(changes).map(([key, value]) => [mapping[key] ?? key, value]));
      delete payload.versions;
      const row = failIfError(await supabase.from('posts').update(payload)
        .eq('user_id', userId).eq('id', id).select('*, versions(*)').maybeSingle());
      return row ? normalizePost(row) : null;
    },

    async deletePost(userId, id) {
      const post = await this.getPost(userId, id);
      if (!post) return false;
      const versionRows = failIfError(await supabase.from('versions').select('preview_path').eq('post_id', id));
      const paths = versionRows.map((item) => item.preview_path).filter(Boolean);
      if (paths.length) failIfError(await supabase.storage.from(BUCKET).remove(paths));
      const data = failIfError(await supabase.from('posts').delete().eq('user_id', userId).eq('id', id).select('id'));
      return data.length > 0;
    },

    async addVersion(userId, postId, version, file) {
      const post = await this.getPost(userId, postId);
      if (!post) return null;
      const extension = file.originalname.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const storagePath = `${userId}/${postId}/${version.id}.${extension}`;
      failIfError(await supabase.storage.from(BUCKET).upload(storagePath, file.buffer, {
        contentType: file.mimetype, upsert: false
      }));
      try {
        failIfError(await supabase.from('versions').insert({
          id: version.id, post_id: postId, number: version.number,
          label: version.label, note: version.note, preview_path: storagePath
        }));
      } catch (error) {
        await supabase.storage.from(BUCKET).remove([storagePath]);
        throw error;
      }
      return this.getPost(userId, postId);
    }
  };
}
