'use client';

import { useState } from 'react';
import { ListTodo, Plus, X } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Textarea, Field } from '../ui/Input';
import { toast } from '../ui/Toast';

export default function PollModal({ open, onClose, onSend }) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [sending, setSending] = useState(false);

  const addOption = () => {
    if (options.length >= 10) return toast.error('A poll can have at most 10 options');
    setOptions((p) => [...p, '']);
  };

  const removeOption = (i) => {
    if (options.length <= 2) return;
    setOptions((p) => p.filter((_, idx) => idx !== i));
  };

  const setOption = (i, value) => {
    setOptions((p) => p.map((o, idx) => (idx === i ? value : o)));
  };

  const create = async () => {
    const q = question.trim();
    const opts = options.map((o) => o.trim()).filter(Boolean);
    if (!q) return toast.error('Poll question is required');
    if (opts.length < 2) return toast.error('Add at least two options');
    if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) return toast.error('Poll options must be unique');

    setSending(true);
    try {
      await onSend({ type: 'poll', poll: { question: q, options: opts.map((text) => ({ text })) } });
      toast.success('Poll sent');
      setQuestion('');
      setOptions(['', '']);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create a poll"
      footer={
        <Button onClick={create} loading={sending}>
          <ListTodo size={15} /> Send poll
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Question">
          <Textarea
            autoFocus
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="What would you like to ask?"
            rows={2}
          />
        </Field>

        <div>
          <p className="label">Options</p>
          <div className="space-y-2">
            {options.map((opt, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  value={opt}
                  onChange={(e) => setOption(i, e.target.value)}
                  placeholder={`Option ${i + 1}`}
                  maxLength={200}
                />
                {options.length > 2 && (
                  <button
                    onClick={() => removeOption(i)}
                    className="shrink-0 rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger"
                    title="Remove option"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <button onClick={addOption} className="mt-2 flex items-center gap-1.5 text-sm font-medium text-accent transition hover:opacity-80">
            <Plus size={15} /> Add option
          </button>
        </div>
      </div>
    </Modal>
  );
}
