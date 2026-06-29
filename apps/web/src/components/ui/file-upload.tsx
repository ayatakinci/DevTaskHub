'use client';
import { useRef, useState } from 'react';
import { api } from '@/lib/api';
import { Paperclip, X, Upload, FileText, AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';

interface UploadedFile {
  s3Key: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  url?: string;
}

interface FileUploadProps {
  taskId?: string;
  onUploaded?: (file: UploadedFile) => void;
  maxSizeMb?: number;
  accept?: string;
}

interface FileItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  status: 'pending' | 'uploading' | 'done' | 'error';
  progress: number;
  errorMsg?: string;
  s3Key?: string;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export function FileUpload({
  taskId,
  onUploaded,
  maxSizeMb = 50,
  accept = '*/*',
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [dragOver, setDragOver] = useState(false);

  function updateFile(id: string, patch: Partial<FileItem>) {
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }

  async function uploadFile(file: File) {
    const id = crypto.randomUUID();
    const item: FileItem = {
      id,
      name: file.name,
      size: file.size,
      mimeType: file.type || 'application/octet-stream',
      status: 'pending',
      progress: 0,
    };

    if (file.size > maxSizeMb * 1024 * 1024) {
      setFiles((prev) => [
        ...prev,
        { ...item, status: 'error', errorMsg: `Exceeds ${maxSizeMb} MB limit` },
      ]);
      return;
    }

    setFiles((prev) => [...prev, { ...item, status: 'uploading' }]);

    try {
      // 1 — get presigned PUT URL from our API
      const { data: presignRes } = await api.post('/files/presign', {
        originalName: file.name,
        mimeType: item.mimeType,
        sizeBytes: file.size,
      });
      const { uploadUrl, s3Key } = presignRes.data as { uploadUrl: string; s3Key: string };

      // 2 — upload directly to S3 with XHR so we get progress events
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            updateFile(id, { progress: Math.round((e.loaded / e.total) * 100) });
          }
        };
        xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`S3 ${xhr.status}`)));
        xhr.onerror = () => reject(new Error('Upload failed'));
        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', item.mimeType);
        xhr.send(file);
      });

      // 3 — confirm the upload with our API so it creates a FileAttachment record
      const { data: confirmRes } = await api.post('/files/confirm', {
        s3Key,
        originalName: file.name,
        mimeType: item.mimeType,
        sizeBytes: file.size,
        ...(taskId ? { taskId } : {}),
      });
      const attachment = confirmRes.data as UploadedFile;

      updateFile(id, { status: 'done', progress: 100, s3Key });
      onUploaded?.(attachment);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      updateFile(id, { status: 'error', errorMsg: msg, progress: 0 });
    }
  }

  function handleFiles(fileList: FileList | null) {
    if (!fileList) return;
    Array.from(fileList).forEach(uploadFile);
  }

  function removeFile(id: string) {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  }

  return (
    <div className="space-y-2">
      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload files"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={clsx(
          'flex flex-col items-center justify-center gap-2 px-4 py-6',
          'border-2 border-dashed rounded-xl cursor-pointer transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
          dragOver
            ? 'border-brand-400 bg-brand-50'
            : 'border-gray-200 bg-gray-50 hover:border-brand-300 hover:bg-brand-50/50',
        )}
      >
        <Upload size={20} className={dragOver ? 'text-brand-500' : 'text-gray-400'} aria-hidden />
        <div className="text-center">
          <p className="text-sm font-medium text-gray-600">
            {dragOver ? 'Drop to upload' : 'Click or drag files here'}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">Up to {maxSizeMb} MB per file</p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={accept}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {/* File list */}
      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-2.5 px-3 py-2 bg-white border border-gray-200
                         rounded-lg text-sm"
            >
              {f.status === 'error' ? (
                <AlertCircle size={15} className="text-red-500 shrink-0" aria-hidden />
              ) : (
                <FileText size={15} className="text-gray-400 shrink-0" aria-hidden />
              )}

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-gray-700 font-medium">{f.name}</span>
                  <span className="text-xs text-gray-400 shrink-0">{formatBytes(f.size)}</span>
                </div>

                {f.status === 'uploading' && (
                  <div className="mt-1 h-1 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand-500 transition-all duration-200 rounded-full"
                      style={{ width: `${f.progress}%` }}
                    />
                  </div>
                )}

                {f.status === 'error' && (
                  <p className="text-xs text-red-500 mt-0.5">{f.errorMsg}</p>
                )}

                {f.status === 'done' && (
                  <div className="flex items-center gap-1 mt-0.5">
                    <Paperclip size={11} className="text-green-500" aria-hidden />
                    <span className="text-xs text-green-600">Uploaded</span>
                  </div>
                )}
              </div>

              <button
                onClick={() => removeFile(f.id)}
                className="p-0.5 rounded text-gray-400 hover:text-gray-600 transition-colors
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                aria-label={`Remove ${f.name}`}
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
