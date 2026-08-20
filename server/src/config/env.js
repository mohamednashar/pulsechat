import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpiresIn: '30d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
};
