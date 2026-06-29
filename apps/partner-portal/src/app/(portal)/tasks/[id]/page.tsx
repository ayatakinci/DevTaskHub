'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, MessageSquare, Paperclip, Send } from 'lucide-react';

interface Comment {
  id: string;
  content: string;
  createdAt: string;
  author: { firstName: string; lastName: string };
}

interface TaskDetail {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority: string;
  dueDate?: string;
  comments?: Comment[];
}

export default function PartnerTaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [comment, setComment] = useState('');
  const [posting, setPosting] = useState(false);
  const [loading, setLoading] = useState(true);

  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
  const token = () => localStorage.getItem('partner_access_token');

  useEffect(() => {
    fetch(`${apiBase}/api/v1/projects/any/tasks/${id}`, {
      headers: { Authorization: `Bearer ${token()}` },
    })
      .then((r) => r.json())
      .then((b) => setTask(b.data))
      .finally(() => setLoading(false));
  }, [id]);

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    setPosting(true);
    try {
      const res = await fetch(`${apiBase}/api/v1/tasks/${id}/comments`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content: comment }),
      });
      const body = await res.json();
      setTask((t) => t ? { ...t, comments: [...(t.comments ?? []), body.data] } : t);
      setComment('');
    } finally {
      setPosting(false);
    }
  }

  if (loading) {
    return <div className="h-64 bg-white rounded-xl animate-pulse" />;
  }
  if (!task) {
    return <p className="text-slate-500">Task not found.</p>;
  }

  return (
    <div className="space-y-6">
      <Link href="/tasks" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft size={14} /> Back to tasks
      </Link>

      {/* Task header */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900">{task.title}</h1>
            {task.dueDate && (
              <p className="text-sm text-slate-400 mt-1">
                Due {new Date(task.dueDate).toLocaleDateString()}
              </p>
            )}
          </div>
          <span className="text-xs font-semibold uppercase tracking-wider bg-slate-100 text-slate-600 px-2 py-1 rounded-full">
            {task.status.replace('_', ' ')}
          </span>
        </div>
        {task.description && (
          <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
            {task.description}
          </p>
        )}
      </div>

      {/* Comments */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="flex items-center gap-2 font-semibold text-slate-800 mb-4">
          <MessageSquare size={16} />
          Comments
          {task.comments?.length ? (
            <span className="text-xs font-normal text-slate-400">({task.comments.length})</span>
          ) : null}
        </h2>

        <div className="space-y-4 mb-6">
          {(task.comments ?? []).map((c) => (
            <div key={c.id} className="flex gap-3">
              <div className="h-7 w-7 rounded-full bg-indigo-400 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                {c.author.firstName[0]}
              </div>
              <div className="flex-1">
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-sm font-medium text-slate-800">
                    {c.author.firstName} {c.author.lastName}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(c.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-slate-600">{c.content}</p>
              </div>
            </div>
          ))}

          {!task.comments?.length && (
            <p className="text-sm text-slate-400 text-center py-4">
              No comments yet — be the first to add one
            </p>
          )}
        </div>

        {/* Comment form */}
        <form onSubmit={submitComment} className="flex gap-2">
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Write a comment…"
            className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm
                       focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={posting || !comment.trim()}
            className="bg-indigo-600 text-white rounded-lg px-4 py-2 text-sm font-medium
                       hover:bg-indigo-700 transition disabled:opacity-50 flex items-center gap-1.5"
          >
            <Send size={13} />
            {posting ? 'Sending…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
}
