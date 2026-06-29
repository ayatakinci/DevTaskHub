'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done' | 'cancelled';
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low' | 'none';

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  sequenceNumber: number;
  position: number;
  dueDate?: string;
  estimate?: number;
  assignee?: { id: string; firstName: string; lastName: string; avatarUrl?: string };
  reporter?: { id: string; firstName: string; lastName: string };
  labels?: { id: string; name: string; color: string }[];
}

export function useTasks(projectId: string, params?: Record<string, string>) {
  return useQuery({
    queryKey: ['tasks', projectId, params],
    queryFn: async () => {
      const { data } = await api.get(`/projects/${projectId}/tasks`, { params });
      return data.data as Task[];
    },
    enabled: !!projectId,
  });
}

export function useUpdateTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<Task> & { id: string }) => {
      const { data } = await api.patch(`/projects/${projectId}/tasks/${id}`, payload);
      return data.data as Task;
    },
    // Optimistic update: apply change immediately, roll back on error
    onMutate: async (variables) => {
      await qc.cancelQueries({ queryKey: ['tasks', projectId] });
      const previous = qc.getQueryData<Task[]>(['tasks', projectId]);
      qc.setQueryData<Task[]>(['tasks', projectId], (old = []) =>
        old.map((t) => (t.id === variables.id ? { ...t, ...variables } : t)),
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(['tasks', projectId], ctx.previous);
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['tasks', projectId] }),
  });
}

export function useCreateTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Task>) => {
      const { data } = await api.post(`/projects/${projectId}/tasks`, payload);
      return data.data as Task;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks', projectId] }),
  });
}
