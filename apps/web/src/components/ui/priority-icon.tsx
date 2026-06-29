import type { TaskPriority } from '@/hooks/useTasks';

const config: Record<TaskPriority, { label: string; color: string; icon: string }> = {
  urgent: { label: 'Urgent', color: 'text-red-500',    icon: '⚡' },
  high:   { label: 'High',   color: 'text-orange-500', icon: '▲' },
  medium: { label: 'Medium', color: 'text-amber-500',  icon: '●' },
  low:    { label: 'Low',    color: 'text-sky-500',    icon: '▼' },
  none:   { label: 'None',   color: 'text-gray-400',   icon: '○' },
};

export function PriorityIcon({ priority }: { priority: TaskPriority }) {
  const { icon, color, label } = config[priority];
  return (
    <span className={color} title={label} aria-label={label}>
      {icon}
    </span>
  );
}
