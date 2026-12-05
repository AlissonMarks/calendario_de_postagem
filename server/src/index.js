import crypto from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import { localStore } from './localStore.js';
import { createSupabaseStore } from './supabaseStore.js';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../../.env') });

const uploadsDir = path.resolve(here, '../uploads');
await mkdir(uploadsDir, { recursive: true });

const app = express();
const port = Number(process.env.PORT || 3333);
const serverSecret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const useSupabase = process.env.NODE_ENV !== 'test' && Boolean(process.env.SUPABASE_URL && serverSecret);
const store = useSupabase
  ? createSupabaseStore(process.env.SUPABASE_URL, serverSecret)
  : localStore;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => callback(null, file.mimetype.startsWith('image/'))
});

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(uploadsDir));

app.get('/api/health', (_request, response) => {
  response.json({ ok: true, database: useSupabase ? 'supabase' : 'local-json', authRequired: useSupabase });
});

app.use('/api', async (request, response, next) => {
  if (!useSupabase) {
    request.user = { id: 'local-demo', email: 'demo@studio.local' };
    return next();
  }
  const token = request.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return response.status(401).json({ error: 'Faça login para continuar.' });
  try {
    const user = await store.authenticate(token);
    if (!user) return response.status(401).json({ error: 'Sua sessão expirou. Entre novamente.' });
    request.user = user;
    next();
  } catch (error) { next(error); }
});

app.get('/api/clients', async (request, response, next) => {
  try { response.json(await store.getClients(request.user.id)); } catch (error) { next(error); }
});

app.post('/api/clients', async (request, response, next) => {
  try {
    const { name, color = '#7568e8' } = request.body;
    if (!name?.trim()) return response.status(400).json({ error: 'Nome do cliente é obrigatório.' });
    const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
    const client = await store.createClient(request.user.id, {
      id: crypto.randomUUID(), name: name.trim(), color, initials, active: true, createdAt: new Date().toISOString()
    });
    response.status(201).json(client);
  } catch (error) { next(error); }
});

app.get('/api/posts', async (request, response, next) => {
  try { response.json(await store.getPosts(request.user.id, request.query.month)); } catch (error) { next(error); }
});

app.get('/api/posts/:id', async (request, response, next) => {
  try {
    const post = await store.getPost(request.user.id, request.params.id);
    if (!post) return response.status(404).json({ error: 'Material não encontrado.' });
    response.json(post);
  } catch (error) { next(error); }
});

app.post('/api/posts', async (request, response, next) => {
  try {
    const { clientId, title, scheduledDate } = request.body;
    if (!clientId || !title?.trim() || !scheduledDate) {
      return response.status(400).json({ error: 'Cliente, título e data são obrigatórios.' });
    }
    const clients = await store.getClients(request.user.id);
    if (!clients.some((client) => client.id === clientId)) {
      return response.status(400).json({ error: 'Cliente inválido.' });
    }
    const now = new Date().toISOString();
    const post = await store.createPost(request.user.id, {
      id: crypto.randomUUID(), clientId, title: title.trim(), scheduledDate,
      scheduledTime: request.body.scheduledTime || '12:00', channel: request.body.channel || 'Instagram',
      format: request.body.format || 'Imagem', status: request.body.status || 'brainstorm',
      caption: request.body.caption || '', priority: request.body.priority || 'media',
      versions: [], createdAt: now, updatedAt: now
    });
    response.status(201).json(post);
  } catch (error) { next(error); }
});

app.patch('/api/posts/:id', async (request, response, next) => {
  try {
    const allowed = ['clientId', 'title', 'scheduledDate', 'scheduledTime', 'channel', 'format', 'status', 'caption', 'priority'];
    const changes = Object.fromEntries(Object.entries(request.body).filter(([key]) => allowed.includes(key)));
    const post = await store.updatePost(request.user.id, request.params.id, changes);
    if (!post) return response.status(404).json({ error: 'Material não encontrado.' });
    response.json(post);
  } catch (error) { next(error); }
});

app.delete('/api/posts/:id', async (request, response, next) => {
  try {
    const deleted = await store.deletePost(request.user.id, request.params.id);
    if (!deleted) return response.status(404).json({ error: 'Material não encontrado.' });
    response.status(204).end();
  } catch (error) { next(error); }
});

app.post('/api/posts/:id/versions', upload.single('file'), async (request, response, next) => {
  try {
    if (!request.file) return response.status(400).json({ error: 'Selecione uma imagem.' });
    const post = await store.getPost(request.user.id, request.params.id);
    if (!post) return response.status(404).json({ error: 'Material não encontrado.' });
    const version = {
      id: crypto.randomUUID(), number: post.versions.length + 1,
      label: request.body.label || `Versão ${post.versions.length + 1}`,
      note: request.body.note || '', createdAt: new Date().toISOString()
    };
    if (useSupabase) {
      return response.status(201).json(await store.addVersion(request.user.id, post.id, version, request.file));
    }
    const extension = path.extname(request.file.originalname).toLowerCase() || '.jpg';
    const filename = `${version.id}${extension}`;
    await writeFile(path.join(uploadsDir, filename), request.file.buffer);
    version.previewUrl = `/uploads/${filename}`;
    response.status(201).json(await store.addVersion(request.user.id, post.id, version));
  } catch (error) { next(error); }
});

app.use((error, _request, response, _next) => {
  console.error(error);
  const fileTooLarge = error.code === 'LIMIT_FILE_SIZE';
  response.status(fileTooLarge ? 413 : 500).json({
    error: fileTooLarge ? 'A imagem deve ter no máximo 8 MB.' : 'Não foi possível concluir a operação.'
  });
});

export { app };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  app.listen(port, () => {
    console.log(`Studio Calendário API em http://localhost:${port} (${useSupabase ? 'Supabase + Auth + Storage' : 'demonstração local'})`);
  });
}
