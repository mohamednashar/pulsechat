import { ScheduledMessage } from '../models/ScheduledMessage.js';
import { Reminder } from '../models/Reminder.js';
import { Conversation } from '../models/Conversation.js';
import * as messageService from './messages.js';
import { pushNotification } from '../utils/notify.js';

let timer = null;

export function startScheduler() {
  if (timer) return;
  const tick = () => {
    processDueScheduled().catch((err) => console.error('[scheduler:scheduled]', err));
    processDueReminders().catch((err) => console.error('[scheduler:reminders]', err));
  };
  tick();
  timer = setInterval(tick, 15000);
}

export function stopScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}

async function processDueScheduled() {
  const due = await ScheduledMessage.find({ status: 'pending', scheduledAt: { $lte: new Date() } }).limit(50);
  for (const sm of due) {
    try {
      const convo = await Conversation.findById(sm.conversation);
      if (!convo) {
        sm.status = 'cancelled';
        await sm.save();
        continue;
      }
      const isMember = convo.participants.some((p) => String(p.user) === String(sm.user));
      if (!isMember) {
        sm.status = 'cancelled';
        await sm.save();
        continue;
      }
      if (sm.type === 'poll') {
        sm.status = 'cancelled';
        await sm.save();
        continue;
      }
      await messageService.createMessage({
        conversationId: sm.conversation,
        senderId: sm.user,
        text: sm.text,
        type: sm.type,
        file: sm.file,
        replyTo: sm.replyTo?.id || null,
      });
      sm.status = 'sent';
      sm.sentAt = new Date();
      await sm.save();
    } catch (err) {
      console.error(`[scheduler] Failed to send scheduled message ${sm._id}:`, err.message);
      sm.status = 'failed';
      await sm.save();
    }
  }
}

async function processDueReminders() {
  const due = await Reminder.find({ fired: false, fireAt: { $lte: new Date() } }).limit(50);
  for (const r of due) {
    await pushNotification({
      user: r.user,
      type: 'reminder',
      title: r.title || 'Reminder',
      body: r.body || 'Time to follow up.',
      link: r.link || '',
    });
    r.fired = true;
    r.firedAt = new Date();
    await r.save();
  }
}
