'use client';
import { useDraggable } from '@dnd-kit/core';
import { clsx } from 'clsx';
import type { Task } from '@/hooks/useTasks';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { PriorityIcon } from '@/components/ui/priority-icon';

interface TaskCardProps {
  task: Task;
  onClick?: (task: Task) => void;
}

const priorityBadgeVariant = {
  urgent: 'danger',
  high:   'warning',
  medium: 'info',
  low:    'default',
  none:   'default',
} as const;

export function TaskCard({ task, onClick }: TaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { task },
  });

  const style = transform
    ? { transform: `translate(${transform.x}px, ${transform.y}px)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => onClick?.(task)}
      className={clsx(
        'group bg-white rounded-lg border border-gray-200 p-3 cursor-grab active:cursor-grabbing',
        'hover:border-brand-300 hover:shadow-sm transition-all select-none',
        isDragging && 'opacity-50 shadow-lg rotate-1 z-50',
      )}
    >
      {/* Labels row */}
      {task.labels && task.labels.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {task.labels.map((label) => (
            <span
              key={label.id}
              className="inline-block h-1.5 w-8 rounded-full"
              style={{ backgroundColor: label.color }}
              title={label.name}
            />
          ))}
        </div>
      )}

      {/* Title */}
      <p className="text-sm font-medium text-gray-800 leading-snug line-clamp-2">
        {task.title}
      </p>

      {/* Footer */}
      <div className="flex items-center justify-between mt-2.5">
        <div className="flex items-center gap-1.5">
          <PriorityIcon priority={task.priority} />
          {task.dueDate && (
            <span className="text-xs text-gray-400">
              {new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
          )}
          {task.estimate != null && (
            <span className="text-xs text-gray-400 bg-gray-100 px-1 rounded">
              {task.estimate}pt
            </span>
          )}
        </div>
        {task.assignee && (
          <Avatar
            size="xs"
            name={`${task.assignee.firstName} ${task.assignee.lastName}`}
            src={task.assignee.avatarUrl}
          />
        )}
      </div>
    </div>
  );
}
