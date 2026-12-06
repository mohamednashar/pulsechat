import 'dotenv/config';

const clientUrls = (process.env.CLIENT_URL || 'http://localhost:3000')
  .split(',')
  .map((u) => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const env = {
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpiresIn: '30d',
  clientUrl: clientUrls[0] || 'http://localhost:3000',
  clientUrls,
};

export function corsOrigin(origin, callback) {
  if (!origin) return callback(null, true);
  const normalized = origin.replace(/\/+$/, '');
  if (env.clientUrls.includes(normalized)) return callback(null, true);
  return callback(new Error(`Origin ${origin} not allowed by CORS`));
}
