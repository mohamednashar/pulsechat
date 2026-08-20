'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MessageSquareText, ArrowLeft, MailCheck } from 'lucide-react';
import { api } from '../../../lib/api';
import Button from '../../../components/ui/Button';
import { Input, Field } from '../../../components/ui/Input';
import { toast } from '../../../components/ui/Toast';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [devLink, setDevLink] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await api.post('/auth/forgot-password', { email });
      setSent(true);
      setDevLink(data.resetLink || '');
      toast.success('Reset link sent');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <div className="mb-8 flex items-center gap-2.5 lg:hidden">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white">
          <MessageSquareText size={18} />
        </div>
        <span className="text-xl font-bold">PulseChat</span>
      </div>

      {sent ? (
        <>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-success/10 text-success">
            <MailCheck size={24} />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Check your inbox</h1>
          <p className="mt-2 text-sm text-muted">
            We sent a password reset link to <span className="font-medium text-main">{email}</span>.
            The link expires in 1 hour.
          </p>
          {devLink && (
            <div className="mt-4 rounded-xl border border-edge bg-surface-2 p-3 text-xs text-muted">
              <p className="font-semibold text-accent">Dev mode reset link:</p>
              <a href={devLink} className="break-all hover:underline">{devLink}</a>
            </div>
          )}
          <Link href="/login" className="btn-outline mt-6 w-full">
            <ArrowLeft size={15} /> Back to login
          </Link>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold tracking-tight">Forgot your password?</h1>
          <p className="mt-1 text-sm text-muted">
            Enter your account email and we&apos;ll send you a link to reset it.
          </p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <Field label="Email">
              <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" />
            </Field>
            <Button type="submit" loading={loading} className="w-full" size="lg">
              Send reset link
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            Remembered it?{' '}
            <Link href="/login" className="font-semibold text-accent hover:underline">
              Back to login
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
