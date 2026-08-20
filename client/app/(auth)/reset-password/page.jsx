'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MessageSquareText, ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import { useAuthStore } from '../../../lib/stores/authStore';
import Button from '../../../components/ui/Button';
import { Input, Field } from '../../../components/ui/Input';
import { toast } from '../../../components/ui/Toast';

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="animate-pulse space-y-3"><div className="h-12 w-12 rounded-2xl bg-surface-3" /><div className="h-6 w-48 rounded bg-surface-3" /><div className="h-4 w-64 rounded bg-surface-3" /></div>}>
      <ResetForm />
    </Suspense>
  );
}

function ResetForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) toast.error('Missing reset token');
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    if (password !== confirm) return toast.error('Passwords do not match');
    if (password.length < 6) return toast.error('Password must be at least 6 characters');
    setLoading(true);
    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/auth/reset-password`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      }).then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.message || 'Reset failed');
        return data;
      }).then((data) => useAuthStore.setState({ user: data.user, loading: false }));
      setDone(true);
      toast.success('Password updated');
      setTimeout(() => router.push('/chat'), 1500);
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

      {done ? (
        <>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-success/10 text-success">
            <CheckCircle2 size={24} />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Password updated</h1>
          <p className="mt-2 text-sm text-muted">Taking you to your conversations…</p>
        </>
      ) : (
        <>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <KeyRound size={22} />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Set a new password</h1>
          <p className="mt-1 text-sm text-muted">Choose a strong password you don&apos;t use elsewhere.</p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <Field label="New password">
              <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete="new-password" />
            </Field>
            <Field label="Confirm password">
              <Input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat your password" autoComplete="new-password" />
            </Field>
            <Button type="submit" loading={loading} className="w-full" size="lg">
              Reset password
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            <Link href="/login" className="font-semibold text-accent hover:underline">
              <ArrowLeft size={13} className="mr-1 inline" /> Back to login
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
