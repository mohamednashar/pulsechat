'use client';

import { useRef, useState, useEffect, useCallback } from 'react';
import { Send, Plus, Smile, X, Pencil, Reply as ReplyIcon, Image as ImageIcon, Mic, CalendarClock, ListTodo } from 'lucide-react';
import EmojiPicker from './EmojiPicker';
import ScheduleModal from './ScheduleModal';
import PollModal from './PollModal';
import { api } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { toast } from '../ui/Toast';
import { cn, formatBytes } from '../../lib/utils';

export default function MessageComposer({
  conversationId,
  onSend,
  replyTo,
  clearReply,
  editing,
  clearEditing,
  onEditSave,
  onUploaded,
  disabled = false,
}) {
  const [text, setText] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recTime, setRecTime] = useState(0);
  const fileRef = useRef(null);
  const taRef = useRef(null);
  const typingTimer = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const recTimerRef = useRef(null);
  const recStartRef = useRef(0);

  useEffect(() => {
    if (editing) setText(editing.text);
  }, [editing]);

  useEffect(() => {
    return () => {
      clearInterval(recTimerRef.current);
      clearTimeout(typingTimer.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const emitTyping = (isTyping) => {
    getSocket().emit('typing', { conversationId, isTyping });
  };

  const emitRecording = (isRecording) => {
    getSocket().emit('recording', { conversationId, isRecording });
  };

  const onInput = (e) => {
    setText(e.target.value);
    emitTyping(true);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => emitTyping(false), 1600);
  };

  const pickFiles = (e) => {
    const files = [...e.target.files];
    setAttachments((prev) => [...prev, ...files.map((f) => ({ file: f, kind: f.type.startsWith('image/') ? 'image' : 'file' }))]);
    e.target.value = '';
  };

  const uploadAttachments = async (list) => {
    const results = [];
    for (const { file } of list) {
      const fd = new FormData();
      fd.append('file', file);
      const { file: uploaded } = await api.upload('/files', fd);
      results.push(uploaded);
    }
    return results;
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      streamRef.current = stream;
      recStartRef.current = Date.now();
      setRecording(true);
      setRecTime(0);
      emitRecording(true);
      recTimerRef.current = setInterval(() => setRecTime((t) => t + 1), 1000);
    } catch {
      toast.error('Microphone access was denied or unavailable');
    }
  };

  const stopRecording = async () => {
    clearInterval(recTimerRef.current);
    setRecording(false);
    emitRecording(false);
    const recorder = mediaRecorderRef.current;
    const stream = streamRef.current;
    mediaRecorderRef.current = null;
    streamRef.current = null;
    stream?.getTracks().forEach((t) => t.stop());
    if (!recorder || recorder.state === 'inactive') return null;
    const blob = await new Promise((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }));
      recorder.stop();
    });
    return blob;
  };

  const sendVoiceMessage = async (blob) => {
    setUploading(true);
    try {
      const duration = Math.max(0.1, Math.round(((Date.now() - recStartRef.current) / 1000) * 10) / 10);
      const fd = new FormData();
      fd.append('file', blob, 'voice-message.webm');
      const { file: uploaded } = await api.upload('/files', fd);
      await onSend({ type: 'voice', file: { ...uploaded, duration }, replyTo: replyTo?.id });
      if (replyTo) clearReply();
      emitTyping(false);
    } catch (err) {
      toast.error(err.message || 'Failed to send voice message');
    } finally {
      setUploading(false);
    }
  };

  const cancelRecording = async () => {
    await stopRecording();
  };

  const finishRecording = async () => {
    const blob = await stopRecording();
    if (blob && blob.size > 0) {
      await sendVoiceMessage(blob);
    }
  };

  const send = async () => {
    const trimmed = text.trim();
    const hasAttachment = attachments.length > 0;
    if (!trimmed && !hasAttachment) return;

    if (editing) {
      if (!trimmed) return toast.error('Message cannot be empty');
      await onEditSave(trimmed);
      setText('');
      return;
    }

    setUploading(true);
    try {
      const uploaded = hasAttachment ? await uploadAttachments(attachments) : [];
      for (const att of uploaded) {
        await onSend({ type: att.kind, file: att, replyTo: replyTo?.id });
      }
      if (trimmed) {
        await onSend({ type: 'text', text: trimmed, replyTo: replyTo?.id });
      }
      setText('');
      setAttachments([]);
      if (replyTo) clearReply();
      onUploaded?.();
      emitTyping(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const removeAttachment = (i) => setAttachments((p) => p.filter((_, idx) => idx !== i));

  return (
    <div className="shrink-0 border-t border-edge bg-surface px-3 pb-3 pt-2">
      {(replyTo || editing) && (
        <div className="mb-2 flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-sm animate-fade-in">
          {editing ? <Pencil size={14} className="text-accent" /> : <ReplyIcon size={14} className="text-accent" />}
          <div className="min-w-0 flex-1">
            <span className="text-xs font-semibold text-accent">{editing ? 'Editing message' : `Replying to ${replyTo.sender}`}</span>
            <p className="line-clamp-1 text-xs text-muted">{editing ? editing.text : replyTo.text}</p>
          </div>
          <button onClick={() => (editing ? clearEditing() : clearReply())} className="rounded-lg p-1 text-muted hover:bg-accent/20 hover:text-accent">
            <X size={14} />
          </button>
        </div>
      )}

      {attachments.length > 0 && (
        <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
          {attachments.map((a, i) => (
            <div key={i} className="relative shrink-0">
              {a.kind === 'image' ? (
                <AttachmentImage file={a.file} />
              ) : (
                <div className="flex h-20 w-32 flex-col items-center justify-center gap-1 rounded-xl border border-edge bg-surface-2 text-xs">
                  <ImageIcon size={16} className="text-muted" />
                  <span className="w-24 truncate text-center">{a.file.name}</span>
                  <span className="text-[10px] text-muted">{formatBytes(a.file.size)}</span>
                </div>
              )}
              <button onClick={() => removeAttachment(i)} className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-danger text-white shadow">
                <X size={11} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className={cn('flex items-end gap-2', disabled && 'pointer-events-none opacity-60')}>
        {recording ? (          <>
            <button
              onClick={cancelRecording}
              className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-edge bg-surface-2 text-muted transition hover:text-danger"
              title="Cancel recording"
            >
              <X size={17} />
            </button>
            <div className="flex flex-1 items-center gap-2.5 rounded-2xl border border-edge bg-surface-2 px-4 py-3">
              <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-danger" />
              <Mic size={16} className="shrink-0 text-danger" />
              <span className="text-sm text-main">
                Recording… <span className="font-semibold tabular-nums">{formatSeconds(recTime)}</span>
              </span>
              <div className="ml-auto flex items-center gap-1">
                {[10, 16, 8, 18, 12, 15, 9, 14, 11, 7, 16, 10].map((h, i) => (
                  <span key={i} className="w-[3px] animate-pulse rounded-full bg-accent/70" style={{ height: h }} />
                ))}
              </div>
            </div>
            <button
              onClick={finishRecording}
              disabled={uploading}
              className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-danger text-white shadow-soft transition hover:opacity-90 disabled:opacity-40"
              title="Send voice message"
            >
              {uploading ? <Spinner /> : <Mic size={17} className="fill-current" />}
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => fileRef.current?.click()}
              className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-edge bg-surface-2 text-muted transition hover:border-accent/50 hover:text-accent"
              title="Attach files"
              disabled={disabled}
            >
              <Plus size={19} />
            </button>
            <input ref={fileRef} type="file" multiple hidden onChange={pickFiles} disabled={disabled} />

            <div className="relative flex flex-1 items-end rounded-2xl border border-edge bg-surface-2 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25">
              <button onClick={() => setPickerOpen((o) => !o)} className={cn('p-2.5 pl-3 text-muted transition hover:text-accent', pickerOpen && 'text-accent')} title="Emoji" disabled={disabled}>
                <Smile size={18} />
              </button>
              <button onClick={startRecording} className="p-2.5 text-muted transition hover:text-accent" title="Record voice message" disabled={disabled}>
                <Mic size={18} />
              </button>
              <button onClick={() => setScheduleOpen(true)} className="p-2.5 text-muted transition hover:text-accent" title="Schedule a message" disabled={disabled}>
                <CalendarClock size={18} />
              </button>
              <button onClick={() => setPollOpen(true)} className="p-2.5 text-muted transition hover:text-accent" title="Create a poll" disabled={disabled}>
                <ListTodo size={18} />
              </button>
              <textarea
                ref={taRef}
                value={text}
                onChange={onInput}
                onKeyDown={onKey}
                rows={1}
                readOnly={disabled}
                placeholder={disabled ? 'Messaging unavailable in this chat' : editing ? 'Edit your message…' : 'Type a message…'}
                className="max-h-36 flex-1 resize-none bg-transparent py-2.5 pr-1 text-sm text-main placeholder:text-muted/60 focus:outline-none"
                style={{ minHeight: 42 }}
              />
              {pickerOpen && (
                <EmojiPicker
                  className="bottom-full left-2 mb-2"
                  onClose={() => setPickerOpen(false)}
                  onPick={(e) => {
                    if (e) setText((t) => t + e);
                  }}
                />
              )}
            </div>

            <button
              onClick={send}
              disabled={disabled || uploading || (!text.trim() && attachments.length === 0)}
              className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2f81f7] to-[#1a55c0] text-white shadow-soft transition hover:brightness-110 disabled:opacity-40 disabled:pointer-events-none"
              title="Send"
            >
              {uploading ? <Spinner /> : <Send size={17} />}
            </button>
          </>
        )}
      </div>

      <ScheduleModal open={scheduleOpen} onClose={() => setScheduleOpen(false)} conversationId={conversationId} />
      <PollModal open={pollOpen} onClose={() => setPollOpen(false)} onSend={onSend} />
    </div>
  );
}

function formatSeconds(total) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function AttachmentImage({ file }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  if (!url) return <div className="h-20 w-20 rounded-xl bg-surface-2" />;
  return <img src={url} alt="" className="h-20 w-20 rounded-xl object-cover" />;
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}
