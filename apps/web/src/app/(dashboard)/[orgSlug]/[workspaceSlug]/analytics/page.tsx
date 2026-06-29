'use client';
import {
  CheckCircle,
  AlertCircle,
  Clock,
  TrendingUp,
  BarChart2,
  Loader2,
} from 'lucide-react';
import { useWorkspaceStats } from '@/hooks/useAnalytics';
import { Badge } from '@/components/ui/badge';
import { useWorkspaceId } from '@/context/org-workspace-context';

const STATUS_LABELS: Record<string, string> = {
  backlog: 'Backlog',
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done',
  cancelled: 'Cancelled',
};

const STATUS_COLORS: Record<string, string> = {
  backlog: 'bg-gray-200',
  todo: 'bg-blue-200',
  in_progress: 'bg-yellow-300',
  in_review: 'bg-purple-300',
  done: 'bg-green-400',
  cancelled: 'bg-red-200',
};

const PRIORITY_COLORS: Record<string, string> = {
  urgent: 'bg-red-500',
  high: 'bg-orange-400',
  medium: 'bg-yellow-400',
  low: 'bg-blue-300',
};

export default function AnalyticsPage() {
  const workspaceId = useWorkspaceId();
  const { data: stats, isLoading, error } = useWorkspaceStats(workspaceId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-gray-400" size={32} />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="p-8 text-center text-red-600">
        Failed to load analytics. Check your connection.
      </div>
    );
  }

  const totalOpen = stats.totalTasks - (stats.tasksByStatus['done'] ?? 0) - (stats.tasksByStatus['cancelled'] ?? 0);

  return (
    <div className="p-6 space-y-8 max-w-7xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Workspace Analytics</h1>
        <p className="text-sm text-gray-500 mt-1">Live stats from the API</p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<BarChart2 size={20} className="text-blue-500" />}
          label="Total Tasks"
          value={stats.totalTasks}
          bg="bg-blue-50"
        />
        <StatCard
          icon={<Clock size={20} className="text-yellow-500" />}
          label="Open Tasks"
          value={totalOpen}
          bg="bg-yellow-50"
        />
        <StatCard
          icon={<AlertCircle size={20} className="text-red-500" />}
          label="Overdue"
          value={stats.overdueCount}
          bg="bg-red-50"
        />
        <StatCard
          icon={<TrendingUp size={20} className="text-green-500" />}
          label="Done This Week"
          value={stats.completedThisWeek}
          bg="bg-green-50"
        />
      </div>

      {/* Status breakdown + Priority breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Tasks by Status</h2>
          <div className="space-y-3">
            {Object.entries(stats.tasksByStatus).map(([status, count]) => {
              const pct = stats.totalTasks > 0 ? Math.round((count / stats.totalTasks) * 100) : 0;
              return (
                <div key={status}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">{STATUS_LABELS[status] ?? status}</span>
                    <span className="font-medium">{count}</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${STATUS_COLORS[status] ?? 'bg-gray-300'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Open Tasks by Priority</h2>
          <div className="space-y-3">
            {Object.entries(stats.openByPriority).map(([priority, count]) => (
              <div key={priority} className="flex items-center gap-3">
                <div className={`w-2.5 h-2.5 rounded-full ${PRIORITY_COLORS[priority]}`} />
                <span className="text-sm text-gray-600 capitalize flex-1">{priority}</span>
                <Badge variant="info">{count}</Badge>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-4 border-t border-gray-100">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Completed this month</span>
              <span className="font-semibold text-green-600">{stats.completedThisMonth}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Project summaries */}
      {stats.projectSummaries.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Projects</h2>
          <div className="divide-y divide-gray-100">
            {stats.projectSummaries.map((p) => {
              const total = p.openCount + p.doneCount;
              const pct = total > 0 ? Math.round((p.doneCount / total) * 100) : 0;
              return (
                <div key={p.projectId} className="py-3 flex items-center gap-4">
                  <Badge variant="info">{p.key}</Badge>
                  <span className="flex-1 text-sm font-medium text-gray-800">{p.name}</span>
                  <span className="text-xs text-gray-500">{p.openCount} open</span>
                  <span className="text-xs text-green-600 font-medium">{pct}% done</span>
                  <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-400 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  bg,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  bg: string;
}) {
  return (
    <div className={`${bg} rounded-xl p-4 flex items-center gap-4`}>
      <div className="p-2 bg-white rounded-lg shadow-sm">{icon}</div>
      <div>
        <p className="text-xs text-gray-500 font-medium">{label}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}
