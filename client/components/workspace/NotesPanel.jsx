'use client';

import { useEffect, useState } from 'react';
import { Plus, StickyNote, Trash2, Clock } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Textarea, Field } from '../ui/Input';
import { useWorkspaceStore } from '../../lib/stores/workspaceStore';
import { toast } from '../ui/Toast';
import { timeAgo } from '../../lib/utils';
import { EmptyState } from '../ui/EmptyState';
import ConfirmDialog from '../ui/ConfirmDialog';

export default function NotesPanel() {
  const notes = useWorkspaceStore((s) => s.notes);
  const fetchNotes = useWorkspaceStore((s) => s.fetchNotes);
  const createNote = useWorkspaceStore((s) => s.createNote);
  const updateNote = useWorkspaceStore((s) => s.updateNote);
  const deleteNote = useWorkspaceStore((s) => s.deleteNote);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const remove = (note) => setConfirmDelete(note);

  const confirmDeleteNote = async () => {
    if (!confirmDelete) return;
    try {
      await deleteNote(confirmDelete._id);
      setConfirmDelete(null);
    } catch (err) {
      setConfirmDelete(null);
      toast.error(err.message);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-edge px-4 py-3">
        <div>
          <h2 className="text-base font-semibold">Shared notes</h2>
          <p className="text-xs text-muted">Collaborative notes for the team.</p>
        </div>
        <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus size={15} /> New note
        </Button>
      </div>

      {notes.length === 0 ? (
        <EmptyState icon={StickyNote} title="No notes yet" description="Capture ideas, meeting notes and decisions for the whole team." action={<Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> Write a note</Button>} />
      ) : (
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {notes.map((n) => (
              <div key={n._id} className="card group cursor-pointer bg-surface p-4 transition hover:shadow-soft" onClick={() => { setEditing(n); setOpen(true); }}>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="line-clamp-2 text-sm font-semibold">{n.title}</h3>
                  <button onClick={(e) => { e.stopPropagation(); remove(n); }} className="rounded-lg p-1 text-muted opacity-0 transition hover:bg-danger/10 hover:text-danger group-hover:opacity-100">
                    <Trash2 size={13} />
                  </button>
                </div>
                <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-sm text-muted">{n.content || 'No content yet.'}</p>
                <p className="mt-3 flex items-center gap-1 text-[11px] text-muted">
                  <Clock size={11} /> Updated {timeAgo(n.updatedAt)} by {n.updatedBy?.name || n.createdBy?.name}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <NoteModal open={open} onClose={() => setOpen(false)} editing={editing} onCreate={createNote} onUpdate={updateNote} />

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Delete note?"
        message={confirmDelete ? `"${confirmDelete.title}" will be permanently deleted.` : ''}
        onConfirm={confirmDeleteNote}
      />
    </div>
  );
}

function NoteModal({ open, onClose, editing, onCreate, onUpdate }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(editing?.title || '');
      setContent(editing?.content || '');
    }
  }, [open, editing]);

  const save = async () => {
    setLoading(true);
    try {
      if (editing) {
        await onUpdate(editing._id, { title: title || 'Untitled note', content });
      } else {
        await onCreate({ title: title || 'Untitled note', content });
      }
      toast.success(editing ? 'Note updated' : 'Note created');
      onClose();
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
      title={editing ? 'Edit note' : 'New note'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={loading} onClick={save}>{editing ? 'Save' : 'Create'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Title">
          <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Note title" />
        </Field>
        <Field label="Content">
          <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Write anything…" className="min-h-[240px] font-mono text-sm" />
        </Field>
      </div>
    </Modal>
  );
}
