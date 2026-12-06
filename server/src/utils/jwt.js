import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function signToken(userId) {
  return jwt.sign({ id: userId }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

export const cookieName = 'pulsechat_token';

function cookieOptions() {
  const isCrossSite =
    process.env.NODE_ENV === 'production' ||
    env.clientUrls.some((u) => u.startsWith('https://'));
  return {
    httpOnly: true,
    secure: isCrossSite,
    sameSite: isCrossSite ? 'none' : 'lax',
  };
}

export function setAuthCookie(res, token) {
  res.cookie(cookieName, token, {
    ...cookieOptions(),
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(cookieName, cookieOptions());
}
