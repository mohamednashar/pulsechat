import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

async function ensureSrvDns(uri) {
  if (!uri.startsWith('mongodb+srv://')) return;
  let host;
  try {
    host = new URL(uri).hostname;
  } catch {
    return;
  }
  const probe = new dns.promises.Resolver();
  try {
    await Promise.race([
      Promise.all([probe.resolveSrv(`_mongodb._tcp.${host}`), probe.resolveTxt(host)]),
      new Promise((_, reject) => setTimeout(() => reject(new Error('DNS_TIMEOUT')), 2500)),
    ]);
  } catch {
    console.warn('Default DNS failed/timed out on Atlas SRV/TXT lookup; using 8.8.8.8 / 1.1.1.1');
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

export async function connectDB() {
  if (!env.mongodbUri) {
    console.error('MONGODB_URI is not set. Copy server/.env.example to server/.env and configure your Atlas connection string.');
    process.exit(1);
  }
  await ensureSrvDns(env.mongodbUri);
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongodbUri);
  console.log('Connected to MongoDB Atlas');
}

// GridFS bucket used for file/image uploads. Created lazily.
export function getGridFSBucket(db) {
  const source = db || mongoose.connection.db;
  return new mongoose.mongo.GridFSBucket(source, { bucketName: 'uploads' });
}
