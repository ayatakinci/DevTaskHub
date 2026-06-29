'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface WorkspaceStats {
  tasksByStatus: Record<string, number>;
  totalTasks: number;
  overdueCount: number;
  completedThisWeek: number;
  completedThisMonth: number;
  openByPriority: { urgent: number; high: number; medium: number; low: number };
  projectSummaries: {
    projectId: string;
    name: string;
    key: string;
    openCount: number;
    doneCount: number;
  }[];
}

export function useWorkspaceStats(workspaceId: string) {
  return useQuery({
    queryKey: ['analytics', workspaceId],
    queryFn: async () => {
      const { data } = await api.get(`/workspaces/${workspaceId}/analytics`);
      return data.data as WorkspaceStats;
    },
    enabled: !!workspaceId,
    staleTime: 30_000,
  });
}
