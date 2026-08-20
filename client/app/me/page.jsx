'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, LogOut, Moon, Sun, ArrowLeft, Shield, Mail } from 'lucide-react';
import { useTheme } from 'next-themes';
import AuthGuard from '../../components/ui/AuthGuard';
import Button from '../../components/ui/Button';
import Avatar from '../../components/ui/Avatar';
import { Input, Textarea, Field } from '../../components/ui/Input';
import { useAuthStore } from '../../lib/stores/authStore';
import { api } from '../../lib/api';
import { toast } from '../../components/ui/Toast';
import { formatDateTime } from '../../lib/utils';

export default function MePage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const logout = useAuthStore((s) => s.logout);
  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileRef = useRef(null);

  const saveProfile = async () => {
    setSaving(true);
    try {
      await updateProfile({ name, username, bio });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const changeAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { file: uploaded } = await api.upload('/files', fd);
      await updateProfile({ avatarId: uploaded.id });
      toast.success('Profile picture updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingAvatar(false);
    }
  };

  if (!user) return null;

  return (
    <AuthGuard>
      <div className="flex h-full flex-col">
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-edge bg-surface px-4">
          <button onClick={() => router.push('/chat')} className="rounded-lg p-2 text-muted transition hover:bg-surface-3">
            <ArrowLeft size={18} />
          </button>
          <p className="text-sm font-semibold">Profile & settings</p>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-lg px-4 py-6">
            <div className="card bg-surface p-6">
              <div className="flex flex-col items-center text-center">
                <div className="relative">
                  <Avatar user={user} size={96} />
                  <button
                    onClick={() => fileRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white shadow-soft transition hover:opacity-90 disabled:opacity-50"
                    title="Change picture"
                  >
                    <Camera size={15} />
                  </button>
                </div>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={changeAvatar} />
                <h1 className="mt-3 text-xl font-bold">{user.name}</h1>
                {user.username && <p className="text-sm font-medium text-accent">@{user.username}</p>}
                <p className="flex items-center gap-1 text-sm text-muted"><Mail size={13} /> {user.email}</p>
                <p className="mt-2 text-xs text-muted">Joined {formatDateTime(user.createdAt)}</p>
              </div>
            </div>

            <div className="card mt-4 bg-surface p-6">
              <h2 className="mb-4 text-sm font-semibold">Personal details</h2>
              <div className="space-y-4">
                <Field label="Display name">
                  <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
                </Field>
                <Field label="Username" hint="Your unique handle — 3-20 characters, lowercase, dots and underscores allowed.">
                  <Input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    maxLength={20}
                    pattern="[a-zA-Z0-9._]{3,20}"
                    autoCapitalize="none"
                    placeholder="alexmorgan"
                  />
                </Field>
                <Field label="Bio" hint="Tell others a little about yourself.">
                  <Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} placeholder="Product designer, coffee enthusiast…" />
                </Field>
                <Button loading={saving} onClick={saveProfile}>Save changes</Button>
              </div>
            </div>

            <div className="card mt-4 bg-surface p-6">
              <h2 className="mb-4 text-sm font-semibold">Appearance</h2>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {theme === 'dark' ? <Moon size={18} className="text-accent" /> : <Sun size={18} className="text-amber-500" />}
                  <div>
                    <p className="text-sm font-medium">Theme</p>
                    <p className="text-xs text-muted">Currently in {theme} mode</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                  Switch to {theme === 'dark' ? 'light' : 'dark'}
                </Button>
              </div>
            </div>

            <div className="card mt-4 bg-surface p-6">
              <h2 className="mb-3 text-sm font-semibold">Security</h2>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Shield size={18} className="text-success" />
                  <div>
                    <p className="text-sm font-medium">Signed in</p>
                    <p className="text-xs text-muted">Your session is secured with JWT authentication</p>
                  </div>
                </div>
                <Button variant="danger" size="sm" onClick={() => logout().then(() => router.push('/login'))}>
                  <LogOut size={14} /> Log out
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}
