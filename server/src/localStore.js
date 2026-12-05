import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSeed } from './seed.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(here, '../data');
const dbPath = path.join(dataDir, 'db.json');

let writeQueue = Promise.resolve();

async function ensureDatabase() {
  await mkdir(dataDir, { recursive: true });
  try {
    await readFile(dbPath, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await writeFile(dbPath, JSON.stringify(createSeed(), null, 2));
  }
}

async function readDatabase() {
  await ensureDatabase();
  return JSON.parse(await readFile(dbPath, 'utf8'));
}

async function updateDatabase(mutator) {
  writeQueue = writeQueue.then(async () => {
    const database = await readDatabase();
    const result = await mutator(database);
    await writeFile(dbPath, JSON.stringify(database, null, 2));
    return result;
  });
  return writeQueue;
}

export const localStore = {
  async getClients(_userId) {
    return (await readDatabase()).clients;
  },

  async createClient(_userId, client) {
    return updateDatabase((database) => {
      database.clients.push(client);
      return client;
    });
  },

  async getPosts(_userId, month) {
    const posts = (await readDatabase()).posts;
    return month ? posts.filter((post) => post.scheduledDate.startsWith(month)) : posts;
  },

  async getPost(_userId, id) {
    return (await readDatabase()).posts.find((post) => post.id === id) ?? null;
  },

  async createPost(_userId, post) {
    return updateDatabase((database) => {
      database.posts.push(post);
      return post;
    });
  },

  async updatePost(_userId, id, changes) {
    return updateDatabase((database) => {
      const index = database.posts.findIndex((post) => post.id === id);
      if (index < 0) return null;
      database.posts[index] = { ...database.posts[index], ...changes, id, updatedAt: new Date().toISOString() };
      return database.posts[index];
    });
  },

  async deletePost(_userId, id) {
    return updateDatabase((database) => {
      const index = database.posts.findIndex((post) => post.id === id);
      if (index < 0) return false;
      database.posts.splice(index, 1);
      return true;
    });
  },

  async addVersion(_userId, postId, version) {
    return updateDatabase((database) => {
      const post = database.posts.find((item) => item.id === postId);
      if (!post) return null;
      post.versions.push(version);
      post.updatedAt = new Date().toISOString();
      return post;
    });
  }
};
