import { Block } from '../models/Block.js';

export async function blockUser(blockerId, blockedId) {
  if (String(blockerId) === String(blockedId)) return null;
  const existing = await Block.findOne({ blocker: blockerId, blocked: blockedId });
  if (existing) return existing;
  return Block.create({ blocker: blockerId, blocked: blockedId });
}

export async function unblockUser(blockerId, blockedId) {
  await Block.deleteMany({ blocker: blockerId, blocked: blockedId });
  return { ok: true };
}

// Returns the blocked-user id set for the given user (people THEY blocked).
export async function blockedIds(userId) {
  const docs = await Block.find({ blocker: userId }).select('blocked');
  return docs.map((d) => String(d.blocked));
}

// Returns a set of user ids that blocked the given user.
export async function blockedByIds(userId) {
  const docs = await Block.find({ blocked: userId }).select('blocker');
  return docs.map((d) => String(d.blocker));
}

// Relationship from `me` towards `other`:
//   'blocked-me'   -> I blocked them (they can no longer message me)
//   'blocked-them' -> they blocked me
//   null           -> no relation
export async function getBlockRelation(meId, otherId) {
  const [mine, theirs] = await Promise.all([
    Block.exists({ blocker: meId, blocked: otherId }),
    Block.exists({ blocker: otherId, blocked: meId }),
  ]);
  if (mine) return 'blocked-me';
  if (theirs) return 'blocked-them';
  return null;
}
