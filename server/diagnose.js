import mongoose from 'mongoose';
import 'dotenv/config';

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;

  const convos = await db.collection('conversations').find({ type: 'dm' }).toArray();
  const users = await db.collection('users').find().project({ _id: 1, name: 1, email: 1, username: 1 }).toArray();
  const uMap = Object.fromEntries(users.map((u) => [String(u._id), u]));

  for (const c of convos) {
    console.log('=== convo', c._id);
    console.log('  createdAt:', c.createdAt);
    console.log('  participants:', JSON.stringify(c.participants, null, 2));
    c.participants.forEach((p) => {
      const u = uMap[String(p.user)];
      console.log(`    user=${p.user} -> ${u ? `${u.name} (${u.email || u.username})` : 'MISSING'}`);
    });
    console.log('  lastMessage:', JSON.stringify(c.lastMessage));
    const msgCount = await db.collection('messages').countDocuments({ conversationId: c._id });
    console.log('  messageCount:', msgCount);
  }

  await mongoose.disconnect();
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
