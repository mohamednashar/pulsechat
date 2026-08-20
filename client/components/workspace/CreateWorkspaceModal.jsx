'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Textarea, Field } from '../ui/Input';
import { useWorkspaceStore } from '../../lib/stores/workspaceStore';
import { toast } from '../ui/Toast';

export default function CreateWorkspaceModal({ open, onClose }) {
  const router = useRouter();
  const createWorkspace = useWorkspaceStore((s) => s.createWorkspace);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!name.trim()) return toast.error('Workspace name is required');
    setLoading(true);
    try {
      const ws = await createWorkspace({ name, description });
      toast.success('Workspace created!');
      onClose();
      router.push(`/workspace/${ws.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create a workspace"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={loading} onClick={submit}>Create workspace</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Workspace name" hint="Team, product or project name.">
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Product Design" maxLength={80} />
        </Field>
        <Field label="Description" hint="What is this workspace about?">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="A short summary of the team's mission…" maxLength={400} />
        </Field>
      </div>
    </Modal>
  );
}
