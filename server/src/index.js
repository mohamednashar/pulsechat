import http from 'node:http';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { connectDB } from './config/db.js';
import { env, corsOrigin } from './config/env.js';
import { setupSocket } from './socket/index.js';
import { User } from './models/User.js';
import { notFound, errorHandler } from './middleware/error.js';

import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import fileRoutes from './routes/fileRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import searchRoutes from './routes/searchRoutes.js';
import scheduledRoutes from './routes/scheduledRoutes.js';
import { startScheduler } from './services/scheduler.js';

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/search', searchRoutes);
app.use('/api', scheduledRoutes);

app.use(notFound);
app.use(errorHandler);

await connectDB();

// Clear stale "online" statuses left over from a previous server process.
// On startup there are no live sockets yet, so anyone marked online is a ghost.
await User.updateMany({ status: 'online' }, { $set: { status: 'offline', lastSeen: new Date() } });

setupSocket(server);
startScheduler();

server.listen(env.port, () => {
  console.log(`PulseChat API running on http://localhost:${env.port}`);
});
