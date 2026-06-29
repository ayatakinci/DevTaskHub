'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import {
  Bell,
  CheckCheck,
  UserCheck,
  MessageSquare,
  RefreshCw,
  Clock,
  AlertTriangle,
  Users,
  AtSign,
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatDistanceToNow } from '@/lib/format-date';

// ─── Types ────────────────────────────────────────────────────────────────────

type NotificationType =
  | 'task_assigned'
  | 'task_commented'
  | 'task_status_changed'
  | 'task_due_soon'
  | 'task_overdue'
  | 'project_invite'
  | 'mention';

interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  priority: number;
  createdAt: string;
  metadata: Record<string, unknown>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TYPE_META: Record<NotificationType, { icon: React.ReactNode; color: string }> = {
  task_assigned: {
    icon: <UserCheck size={15} aria-hidden />,
    color: 'text-brand-600 bg-brand-50',
  },
  task_commented: {
    icon: <MessageSquare size={15} aria-hidden />,
    color: 'text-blue-600 bg-blue-50',
  },
  task_status_changed: {
    icon: <RefreshCw size={15} aria-hidden />,
    color: 'text-green-600 bg-green-50',
  },
  task_due_soon: {
    icon: <Clock size={15} aria-hidden />,
    color: 'text-amber-600 bg-amber-50',
  },
  task_overdue: {
    icon: <AlertTriangle size={15} aria-hidden />,
    color: 'text-red-600 bg-red-50',
  },
  project_invite: {
    icon: <Users size={15} aria-hidden />,
    color: 'text-purple-600 bg-purple-50',
  },
  mention: {
    icon: <AtSign size={15} aria-hidden />,
    color: 'text-pink-600 bg-pink-50',
  },
};

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function NotificationsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [unreadOnly, setUnreadOnly] = useState(false);

  const { data: notifications = [], isLoading } = useQuery<Notification[]>({
    queryKey: ['notifications', unreadOnly],
    queryFn: async () => {
      const { data } = await api.get('/notifications', {
        params: unreadOnly ? { unreadOnly: 'true' } : {},
      });
      return data.data;
    },
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllRead = useMutation({
    mutationFn: async () => api.patch('/notifications/read-all'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      toast({ type: 'success', message: 'All notifications marked as read' });
    },
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2.5">
          <Bell size={20} className="text-brand-600" />
          <h1 className="text-xl font-bold text-gray-900">Notifications</h1>
          {unreadCount > 0 && (
            <span className="text-xs bg-brand-600 text-white px-2 py-0.5 rounded-full font-semibold">
              {unreadCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Unread filter toggle */}
          <button
            onClick={() => setUnreadOnly((v) => !v)}
            className={clsx(
              'text-sm px-3 py-1.5 rounded-lg border transition-colors',
              unreadOnly
                ? 'bg-brand-50 border-brand-200 text-brand-700 font-medium'
                : 'border-gray-200 text-gray-500 hover:border-gray-300',
            )}
          >
            Unread only
          </button>

          {/* Mark all read */}
          {unreadCount > 0 && (
            <button
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg
                         border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors
                         disabled:opacity-50"
            >
              <CheckCheck size={14} aria-hidden />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Bell size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">
            {unreadOnly ? 'No unread notifications' : 'No notifications yet'}
          </p>
          <p className="text-sm mt-1">
            {unreadOnly
              ? 'Switch off the filter to see everything'
              : "You're all caught up"}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {notifications.map((n) => {
            const meta = TYPE_META[n.type] ?? TYPE_META.task_assigned;
            return (
              <li
                key={n.id}
                className={clsx(
                  'flex items-start gap-3 p-4 rounded-xl border transition-colors',
                  n.isRead
                    ? 'bg-white border-gray-100 text-gray-500'
                    : 'bg-white border-brand-100 shadow-sm',
                )}
              >
                {/* Icon */}
                <span
                  className={clsx(
                    'mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
                    meta.color,
                  )}
                >
                  {meta.icon}
                </span>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p
                    className={clsx(
                      'text-sm leading-snug',
                      n.isRead ? 'text-gray-500' : 'text-gray-800 font-medium',
                    )}
                  >
                    {n.title}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5 truncate">{n.message}</p>
                  <p className="text-[11px] text-gray-300 mt-1">
                    {formatDistanceToNow(n.createdAt)}
                  </p>
                </div>

                {/* Unread dot + mark read */}
                <div className="flex items-center gap-2 shrink-0">
                  {!n.isRead && (
                    <>
                      <span className="w-2 h-2 rounded-full bg-brand-500" aria-label="Unread" />
                      <button
                        onClick={() => markRead.mutate(n.id)}
                        disabled={markRead.isPending}
                        className="text-xs text-gray-400 hover:text-brand-600 transition-colors disabled:opacity-40"
                        aria-label="Mark as read"
                        title="Mark as read"
                      >
                        <CheckCheck size={14} />
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
