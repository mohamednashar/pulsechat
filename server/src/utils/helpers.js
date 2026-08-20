export class AppError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export const paginate = (query) => {
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 30, 1), 100);
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const skip = (page - 1) * limit;
  return { limit, skip, page };
};

export const serializeUser = (u) => ({
  id: String(u._id),
  name: u.name,
  username: u.username || null,
  email: u.email,
  avatarId: u.avatarId ?? null,
  bio: u.bio ?? '',
  status: u.status ?? 'offline',
  lastSeen: u.lastSeen ?? null,
  createdAt: u.createdAt ?? null,
});
