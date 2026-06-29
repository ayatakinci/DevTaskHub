'use client';
/**
 * Exposed via Module Federation as: partner-portal/TaskList
 *
 * This is a standalone React component that the main web shell (host) can
 * load at runtime without importing from the partner-portal package.
 * It owns its own API fetch so it has no hard dependencies on the host's
 * store — the only contract is the `accessToken` + `projectId` props.
 */
import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, AlertCircle, Loader2 } from 'lucide-react';

export interface PartnerTask {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate?: string;
}

interface TaskListProps {
  projectId: string;
  accessToken: string;
  onTaskClick?: (task: PartnerTask) => void;
  apiBaseUrl?: string;
}

const PRIORITY_CLASSES: Record<string, string> = {
  urgent: 'text-red-600 bg-red-50',
  high: 'text-orange-600 bg-orange-50',
  medium: 'text-amber-600 bg-amber-50',
  low: 'text-sky-600 bg-sky-50',
  none: 'text-gray-500 bg-gray-100',
};

const StatusIcon = ({ status }: { status: string }) => {
  if (status === 'done') return <CheckCircle2 size={16} className="text-emerald-500" />;
  if (status === 'in_progress') return <Clock size={16} className="text-amber-500" />;
  if (status === 'in_review') return <AlertCircle size={16} className="text-violet-500" />;
  return <div className="w-4 h-4 rounded-full bg-slate-200 shrink-0" />;
};

export default function TaskList({
  projectId,
  accessToken,
  onTaskClick,
  apiBaseUrl = 'http://localhost:3001',
}: TaskListProps) {
  const [tasks, setTasks] = useState<PartnerTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!projectId || !accessToken) return;

    fetch(`${apiBaseUrl}/api/v1/projects/${projectId}/tasks`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((r) => {
        if (!r.ok) throw new Error('fetch failed');
        return r.json();
      })
      .then((body) => setTasks(body.data ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [projectId, accessToken, apiBaseUrl]);

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 size={24} className="animate-spin text-gray-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-8 text-center text-red-500 text-sm">
        Failed to load tasks.
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="py-12 text-center text-slate-400">
        <CheckCircle2 size={36} className="mx-auto mb-3 text-slate-300" />
        <p className="font-medium text-sm">No tasks assigned to you</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {tasks.map((task) => (
        <div
          key={task.id}
          role={onTaskClick ? 'button' : undefined}
          tabIndex={onTaskClick ? 0 : undefined}
          onClick={() => onTaskClick?.(task)}
          onKeyDown={(e) => e.key === 'Enter' && onTaskClick?.(task)}
          className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center gap-3
                     hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer"
        >
          <StatusIcon status={task.status} />
          <span className="flex-1 text-sm font-medium text-slate-800 truncate">{task.title}</span>
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${PRIORITY_CLASSES[task.priority] ?? ''}`}>
            {task.priority}
          </span>
          {task.dueDate && (
            <span className="text-xs text-slate-400 shrink-0">
              {new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
