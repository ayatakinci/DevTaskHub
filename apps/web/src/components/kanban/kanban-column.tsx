'use client';
import { useState, useRef, useEffect } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { clsx } from 'clsx';
import type { Task, TaskStatus } from '@/hooks/useTasks';
import { TaskCard } from './task-card';
import { Plus, X } from 'lucide-react';

const statusColors: Record<TaskStatus, string> = {
  backlog:     'bg-gray-400',
  todo:        'bg-blue-400',
  in_progress: 'bg-amber-400',
  in_review:   'bg-violet-400',
  done:        'bg-emerald-400',
  cancelled:   'bg-rose-300',
};

const statusLabels: Record<TaskStatus, string> = {
  backlog:     'Backlog',
  todo:        'To Do',
  in_progress: 'In Progress',
  in_review:   'In Review',
  done:        'Done',
  cancelled:   'Cancelled',
};

interface KanbanColumnProps {
  status: TaskStatus;
  tasks: Task[];
  onTaskClick?: (task: Task) => void;
  onAddTask?: (status: TaskStatus, title: string) => void;
}

// ─── Inline create form ───────────────────────────────────────────────────────

function InlineCreateForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (title: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
    if (e.key === 'Escape') onCancel();
  }

  function handleSubmit() {
    const trimmed = value.trim();
    if (trimmed) onSubmit(trimmed);
    else onCancel();
  }

  return (
    <div className="bg-white rounded-lg border border-brand-300 shadow-sm p-2 space-y-2">
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Task title…"
        rows={2}
        className="w-full text-sm resize-none border-0 outline-none placeholder:text-gray-400 text-gray-800"
        aria-label="New task title"
      />
      <div className="flex items-center gap-1.5">
        <button
          onClick={handleSubmit}
          disabled={!value.trim()}
          className="px-2.5 py-1 text-xs font-medium bg-brand-500 text-white rounded-md
                     hover:bg-brand-600 disabled:opacity-40 disabled:cursor-not-allowed
                     focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 transition-colors"
        >
          Add task
        </button>
        <button
          onClick={onCancel}
          className="p-1 text-gray-400 hover:text-gray-600 rounded transition-colors
                     focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          aria-label="Cancel"
        >
          <X size={14} aria-hidden />
        </button>
      </div>
    </div>
  );
}

// ─── Column ───────────────────────────────────────────────────────────────────

export function KanbanColumn({ status, tasks, onTaskClick, onAddTask }: KanbanColumnProps) {
  const { isOver, setNodeRef } = useDroppable({ id: status });
  const [creating, setCreating] = useState(false);

  function handleCreate(title: string) {
    onAddTask?.(status, title);
    setCreating(false);
  }

  return (
    <div className="flex flex-col w-72 shrink-0">
      {/* Column header */}
      <div className="flex items-center gap-2 mb-2.5 px-1">
        <span
          className={clsx('h-2 w-2 rounded-full shrink-0', statusColors[status])}
          aria-hidden
        />
        <h3 className="text-sm font-semibold text-gray-700">{statusLabels[status]}</h3>
        <span className="ml-auto text-xs text-gray-400 font-mono tabular-nums">{tasks.length}</span>
        <button
          onClick={() => setCreating(true)}
          className="p-0.5 rounded text-gray-400 hover:text-brand-600 transition-colors
                     focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          aria-label={`Add task to ${statusLabels[status]}`}
        >
          <Plus size={13} aria-hidden />
        </button>
      </div>

      {/* Drop zone */}
      <div
        ref={setNodeRef}
        className={clsx(
          'flex-1 min-h-28 rounded-xl p-2 space-y-2 transition-colors',
          isOver ? 'bg-brand-50 ring-2 ring-brand-300' : 'bg-gray-100/70',
        )}
        role="region"
        aria-label={`${statusLabels[status]} column — ${tasks.length} tasks`}
      >
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} onClick={onTaskClick} />
        ))}

        {/* Empty state within column */}
        {tasks.length === 0 && !creating && (
          <div className="flex items-center justify-center h-12 text-xs text-gray-400 italic select-none">
            Drop here
          </div>
        )}

        {/* Inline create form */}
        {creating ? (
          <InlineCreateForm
            onSubmit={handleCreate}
            onCancel={() => setCreating(false)}
          />
        ) : (
          <button
            onClick={() => setCreating(true)}
            className="w-full flex items-center gap-1.5 px-2 py-1.5 text-xs text-gray-400
                       hover:text-gray-700 hover:bg-white rounded-lg transition-colors
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            aria-label={`Add task to ${statusLabels[status]}`}
          >
            <Plus size={12} aria-hidden />
            Add task
          </button>
        )}
      </div>
    </div>
  );
}
