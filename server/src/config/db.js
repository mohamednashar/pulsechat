import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  if (!env.mongodbUri) {
    console.error('MONGODB_URI is not set. Copy server/.env.example to server/.env and configure your Atlas connection string.');
    process.exit(1);
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongodbUri);
  console.log('Connected to MongoDB Atlas');
}

// GridFS bucket used for file/image uploads. Created lazily.
export function getGridFSBucket(db) {
  const source = db || mongoose.connection.db;
  return new mongoose.mongo.GridFSBucket(source, { bucketName: 'uploads' });
}
