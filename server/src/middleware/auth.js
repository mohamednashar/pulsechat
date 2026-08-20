import { User } from '../models/User.js';
import { verifyToken, cookieName } from '../utils/jwt.js';
import { AppError } from '../utils/helpers.js';

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    let token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token && req.cookies) token = req.cookies[cookieName] || null;
    if (!token) throw new AppError(401, 'Not authenticated');

    const payload = verifyToken(token);
    const user = await User.findById(payload.id);
    if (!user) throw new AppError(401, 'Account no longer exists');

    req.user = user;
    next();
  } catch (err) {
    next(new AppError(401, 'Session expired, please sign in again'));
  }
}
