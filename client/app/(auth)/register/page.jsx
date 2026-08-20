'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MessageSquareText } from 'lucide-react';
import { useAuthStore } from '../../../lib/stores/authStore';
import Button from '../../../components/ui/Button';
import { Input, Field } from '../../../components/ui/Input';
import { toast } from '../../../components/ui/Toast';

export default function RegisterPage() {
  const router = useRouter();
  const register = useAuthStore((s) => s.register);
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      toast.error('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await register(form.name, form.username, form.email, form.password);
      toast.success('Account created — welcome to PulseChat!');
      router.push('/chat');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="animate-fade-in">
      <div className="mb-8 flex items-center gap-2.5 lg:hidden">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white">
          <MessageSquareText size={18} />
        </div>
        <span className="text-xl font-bold">PulseChat</span>
      </div>
      <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>
      <p className="mt-1 text-sm text-muted">Join PulseChat and start collaborating.</p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="Full name">
          <Input required value={form.name} onChange={set('name')} placeholder="Alex Morgan" autoComplete="name" />
        </Field>
        <Field label="Username" hint="Others can find you by this handle — lowercase, 3-20 characters.">
          <Input
            required
            value={form.username}
            onChange={set('username')}
            placeholder="alexmorgan"
            pattern="[a-zA-Z0-9._]{3,20}"
            title="3-20 characters using letters, numbers, dots or underscores"
            autoComplete="username"
            autoCapitalize="none"
          />
        </Field>
        <Field label="Email">
          <Input type="email" required value={form.email} onChange={set('email')} placeholder="you@company.com" autoComplete="email" />
        </Field>
        <Field label="Password">
          <Input type="password" required minLength={6} value={form.password} onChange={set('password')} placeholder="At least 6 characters" autoComplete="new-password" />
        </Field>
        <Field label="Confirm password">
          <Input type="password" required value={form.confirm} onChange={set('confirm')} placeholder="Repeat password" autoComplete="new-password" />
        </Field>
        <Button type="submit" loading={loading} className="w-full" size="lg">
          Create account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
