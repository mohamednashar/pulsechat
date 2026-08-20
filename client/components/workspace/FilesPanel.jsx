'use client';

import { useEffect, useRef, useState } from 'react';
import { FolderOpen, Upload, Download, Trash2, FileText, Loader2, Image as ImageIcon, File as FileIcon } from 'lucide-react';
import { useWorkspaceStore } from '../../lib/stores/workspaceStore';
import { useAuthStore } from '../../lib/stores/authStore';
import { toast } from '../ui/Toast';
import { formatBytes, fileURL, timeAgo } from '../../lib/utils';
import { EmptyState } from '../ui/EmptyState';
import { cn } from '../../lib/utils';
import ConfirmDialog from '../ui/ConfirmDialog';

const FILE_TYPE_ICONS = {
  pdf: '📄',
  doc: '📝',
  docx: '📝',
  xls: '📊',
  xlsx: '📊',
  ppt: '🎯',
  pptx: '🎯',
  zip: '📦',
  rar: '📦',
  txt: '📃',
  img: '🖼️',
  png: '🖼️',
  jpg: '🖼️',
  jpeg: '🖼️',
  gif: '🖼️',
  figma: '🎨',
  sketch: '🎨',
  video: '🎬',
  mp4: '🎬',
  mov: '🎬',
  audio: '🎵',
  mp3: '🎵',
};

const getFileIcon = (filename) => {
  const ext = filename?.split('.').pop()?.toLowerCase() || '';
  return FILE_TYPE_ICONS[ext] || '📄';
};

export default function FilesPanel() {
  const user = useAuthStore((s) => s.user);
  const files = useWorkspaceStore((s) => s.files);
  const fetchFiles = useWorkspaceStore((s) => s.fetchFiles);
  const uploadFile = useWorkspaceStore((s) => s.uploadFile);
  const deleteFile = useWorkspaceStore((s) => s.deleteFile);
  const memberRole = useWorkspaceStore((s) => s.memberRole);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [selectedType, setSelectedType] = useState('all');

  useEffect(() => {
    fetchFiles();
  }, [fetchFiles]);

  const upload = async (fileList) => {
    if (!fileList?.length) return;
    setUploading(true);
    let ok = 0;
    try {
      for (const f of fileList) {
        const fd = new FormData();
        fd.append('file', f);
        await uploadFile(fd);
        ok++;
      }
      toast.success(ok > 1 ? `${ok} files uploaded` : 'File uploaded');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const remove = (f) => setConfirmDelete(f);

  const confirmDeleteFile = async () => {
    if (!confirmDelete) return;
    try {
      await deleteFile(confirmDelete._id);
      setConfirmDelete(null);
    } catch (err) {
      toast.error(err.message);
      setConfirmDelete(null);
    }
  };

  const totalSize = files.reduce((sum, f) => sum + f.file.size, 0);
  const filteredFiles = selectedType === 'all' 
    ? files 
    : files.filter((f) => {
        const ext = f.file.name?.split('.').pop()?.toLowerCase() || '';
        if (selectedType === 'images') return ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext);
        if (selectedType === 'documents') return ['pdf', 'doc', 'docx', 'txt', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext);
        return true;
      });

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b border-edge bg-surface px-4 lg:px-6 py-4">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl font-bold">Files</h1>
            <p className="text-xs text-muted mt-1">Team resources and shared documents</p>
          </div>
          <button 
            onClick={() => inputRef.current?.click()} 
            className="btn-primary !py-2 flex items-center gap-2 whitespace-nowrap"
            disabled={uploading}
          >
            {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
            Upload
          </button>
          <input ref={inputRef} type="file" multiple hidden onChange={(e) => upload(e.target.files)} />
        </div>

        {/* Stats */}
        {files.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
            <div className="rounded-xl bg-surface-2 px-3 py-2">
              <p className="text-xs text-muted">Files</p>
              <p className="text-lg font-bold">{files.length}</p>
            </div>
            <div className="rounded-xl bg-surface-2 px-3 py-2">
              <p className="text-xs text-muted">Total Size</p>
              <p className="text-lg font-bold">{formatBytes(totalSize)}</p>
            </div>
            <div className="rounded-xl bg-surface-2 px-3 py-2">
              <p className="text-xs text-muted">Contributors</p>
              <p className="text-lg font-bold">{new Set(files.map((f) => f.uploadedBy._id)).size}</p>
            </div>
          </div>
        )}

        {/* Upload area */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files); }}
          onClick={() => inputRef.current?.click()}
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed py-8 transition',
            dragging ? 'border-accent bg-accent-soft' : 'border-edge hover:border-accent/60'
          )}
        >
          {uploading ? (
            <Loader2 size={24} className="animate-spin text-accent" />
          ) : (
            <Upload size={24} className="text-muted" />
          )}
          <p className="mt-2 text-sm font-medium">Drop files here or click to upload</p>
          <p className="text-xs text-muted">Images, documents, PDFs — up to 25 MB</p>
        </div>
      </div>

      {files.length === 0 ? (
        <EmptyState 
          icon={FolderOpen} 
          title="No shared files yet" 
          description="Upload files to share them with your team."
          action={
            <button 
              onClick={() => inputRef.current?.click()}
              className="btn-primary"
            >
              <Upload size={15} /> Upload File
            </button>
          }
        />
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Filter tabs */}
          <div className="flex gap-2 border-b border-edge px-4 lg:px-6 py-3 overflow-x-auto no-scrollbar">
            {[
              { key: 'all', label: `All (${files.length})` },
              { key: 'images', label: `Images (${files.filter((f) => f.file.mime.startsWith('image/')).length})` },
              { key: 'documents', label: `Documents (${files.filter((f) => ['pdf', 'doc', 'docx', 'txt', 'xls', 'xlsx', 'ppt', 'pptx'].includes(f.file.name?.split('.').pop()?.toLowerCase())).length})` },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setSelectedType(key)}
                className={cn(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition whitespace-nowrap',
                  selectedType === key 
                    ? 'bg-accent-soft text-accent' 
                    : 'text-muted hover:text-main hover:bg-surface-2'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Files list */}
          <div className="flex-1 overflow-y-auto p-4 lg:p-6">
            {filteredFiles.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <p className="text-sm text-muted">No files in this category</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredFiles.map((f) => {
                  const isImage = f.file.mime.startsWith('image/');
                  const canDelete = memberRole !== 'member' || String(f.uploadedBy._id) === String(user.id);
                  
                  return (
                    <div 
                      key={f._id} 
                      className="group flex items-center gap-3 rounded-xl border border-edge bg-surface p-3 transition hover:bg-surface-2 hover:border-accent/30"
                    >
                      {/* File preview/icon */}
                      {isImage ? (
                        <img 
                          src={fileURL(f.file.id)} 
                          alt={f.file.name} 
                          className="h-10 w-10 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-2 text-lg">
                          {getFileIcon(f.file.name)}
                        </div>
                      )}

                      {/* File info */}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-sm">{f.file.name}</p>
                        <p className="text-xs text-muted">
                          {formatBytes(f.file.size)} · {f.uploadedBy?.name} · {timeAgo(f.createdAt)}
                        </p>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <a 
                          href={fileURL(f.file.id, true)} 
                          download 
                          className="flex items-center justify-center h-9 w-9 rounded-lg text-muted transition hover:bg-surface-2 hover:text-main"
                          title="Download"
                        >
                          <Download size={15} />
                        </a>
                        {canDelete && (
                          <button 
                            onClick={() => remove(f)} 
                            className="flex items-center justify-center h-9 w-9 rounded-lg text-muted transition hover:bg-danger/10 hover:text-danger"
                            title="Delete"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Delete file?"
        message={confirmDelete ? `"${confirmDelete.file.name}" will be permanently deleted.` : ''}
        onConfirm={confirmDeleteFile}
      />
    </div>
  );
}
