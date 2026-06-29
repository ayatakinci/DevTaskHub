'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface Project {
  id: string;
  name: string;
  key: string;
  description?: string;
  status: 'active' | 'archived';
  workspaceId: string;
  iconUrl?: string;
  createdBy?: { id: string; firstName: string; lastName: string };
}

export interface CreateProjectInput {
  name: string;
  key: string;
  description?: string;
}

export function useProjects(workspaceId: string) {
  return useQuery({
    queryKey: ['projects', workspaceId],
    queryFn: async () => {
      const { data } = await api.get(`/workspaces/${workspaceId}/projects`);
      return data.data as Project[];
    },
    enabled: !!workspaceId,
  });
}

export function useCreateProject(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateProjectInput) => {
      const { data } = await api.post(`/workspaces/${workspaceId}/projects`, input);
      return data.data as Project;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', workspaceId] }),
  });
}

export function useArchiveProject(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (projectId: string) => {
      const { data } = await api.patch(`/workspaces/${workspaceId}/projects/${projectId}/archive`);
      return data.data as Project;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', workspaceId] }),
  });
}
