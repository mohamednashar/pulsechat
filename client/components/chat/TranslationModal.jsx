'use client';

import { useState, useEffect } from 'react';
import { Globe, Copy, Check, Loader2, X } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { api } from '../../lib/api';
import { toast } from '../ui/Toast';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'Arabic' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'es', label: 'Spanish' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'it', label: 'Italian' },
  { code: 'ru', label: 'Russian' },
  { code: 'zh-CN', label: 'Chinese (Simplified)' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
  { code: 'tr', label: 'Turkish' },
  { code: 'nl', label: 'Dutch' },
  { code: 'hi', label: 'Hindi' },
];

export default function TranslationModal({ open, onClose, text }) {
  const [target, setTarget] = useState('en');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setResult(null);
      setCopied(false);
      setTarget('en');
    }
  }, [open]);

  useEffect(() => {
    if (!open || !text) return;
    let cancelled = false;
    setLoading(true);
    setResult(null);
    api
      .post('/messages/translate', { text, target })
      .then((data) => {
        if (!cancelled) setResult(data);
      })
      .catch((err) => {
        if (!cancelled) toast.error(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, text, target]);

  const copy = async () => {
    if (!result?.translatedText) return;
    try {
      await navigator.clipboard.writeText(result.translatedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <Globe size={16} className="text-accent" /> Translate message
        </span>
      }
      size="md"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <select className="input !py-2 text-sm" value={target} onChange={(e) => setTarget(e.target.value)}>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
          {loading && <Loader2 size={16} className="shrink-0 animate-spin text-accent" />}
        </div>

        <div className="rounded-xl border border-edge bg-surface-2 p-4">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-muted">Original</p>
          <p className="whitespace-pre-wrap text-sm text-main">{text}</p>
        </div>

        <div className="rounded-xl border border-accent/40 bg-accent-soft/40 p-4">
          <div className="mb-1 flex items-center justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-accent">
              {result?.detectedLanguage ? `Translated from ${result.detectedLanguage}` : 'Translation'}
            </p>
            <button onClick={copy} className="flex items-center gap-1 text-xs font-medium text-muted transition hover:text-accent">
              {copied ? <Check size={13} className="text-success" /> : <Copy size={13} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          {loading ? (
            <p className="text-sm text-muted">Translating…</p>
          ) : (
            <p className="whitespace-pre-wrap text-sm font-medium text-main">{result?.translatedText || '—'}</p>
          )}
        </div>

        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X size={14} /> Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
