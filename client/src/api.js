let accessToken = null;

export function setApiAccessToken(token) {
  accessToken = token || null;
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(path, { ...options, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Não foi possível carregar os dados.');
  }
  return response.status === 204 ? null : response.json();
}

export const api = {
  getHealth: () => request('/api/health'),
  getClients: () => request('/api/clients'),
  createClient: (client) => request('/api/clients', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(client)
  }),
  getPosts: (month) => request(`/api/posts?month=${month}`),
  createPost: (post) => request('/api/posts', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(post)
  }),
  updatePost: (id, changes) => request(`/api/posts/${id}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(changes)
  }),
  deletePost: (id) => request(`/api/posts/${id}`, { method: 'DELETE' }),
  addVersion: (id, formData) => request(`/api/posts/${id}/versions`, { method: 'POST', body: formData })
};
