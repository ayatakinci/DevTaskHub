'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Clock, AlertCircle } from 'lucide-react';

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate?: string;
  project?: { name: string; key: string };
}

const statusIcon: Record<string, React.ReactNode> = {
  done: <CheckCircle2 size={16} className="text-emerald-500" />,
  in_progress: <Clock size={16} className="text-amber-500" />,
  in_review: <AlertCircle size={16} className="text-violet-500" />,
};

const priorityColors: Record<string, string> = {
  urgent: 'text-red-600 bg-red-50',
  high: 'text-orange-600 bg-orange-50',
  medium: 'text-amber-600 bg-amber-50',
  low: 'text-sky-600 bg-sky-50',
  none: 'text-gray-500 bg-gray-100',
};

export default function PartnerTasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('partner_access_token');
    const scope = JSON.parse(localStorage.getItem('partner_scope') ?? '{}');

    if (!token || !scope.projectId) {
      setLoading(false);
      return;
    }

    fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/v1/projects/${scope.projectId}/tasks?assigneeId=me`,
      { headers: { Authorization: `Bearer ${token}` } },
    )
      .then((r) => r.json())
      .then((body) => setTasks(body.data ?? []))
      .catch(() => setTasks([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 bg-white rounded-xl border border-slate-200 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-900">My Tasks</h1>
        <p className="text-sm text-slate-500 mt-0.5">Tasks assigned to you in this project</p>
      </div>

      {tasks.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <CheckCircle2 size={40} className="mx-auto mb-3 text-slate-300" />
          <p className="font-medium">No tasks assigned to you yet</p>
          <p className="text-sm mt-1">Check back later or contact your project manager</p>
        </div>
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => (
            <Link
              key={task.id}
              href={`/tasks/${task.id}`}
              className="block bg-white rounded-xl border border-slate-200 px-4 py-3
                         hover:border-indigo-300 hover:shadow-sm transition-all"
            >
              <div className="flex items-center gap-3">
                {statusIcon[task.status] ?? <div className="w-4 h-4 rounded-full bg-slate-200" />}
                <span className="flex-1 text-sm font-medium text-slate-800">{task.title}</span>
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full ${priorityColors[task.priority]}`}
                >
                  {task.priority}
                </span>
                {task.dueDate && (
                  <span className="text-xs text-slate-400">
                    Due {new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
