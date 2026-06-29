'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface SearchResult {
  type: 'task' | 'project';
  id: string;
  title: string;
  subtitle?: string;
}

export function useSearch(workspaceId: string, query: string) {
  return useQuery({
    queryKey: ['search', workspaceId, query],
    queryFn: async () => {
      const { data } = await api.get('/search', {
        params: { workspaceId, q: query, limit: 12 },
      });
      return data.data as SearchResult[];
    },
    enabled: !!workspaceId && query.trim().length >= 2,
    staleTime: 5_000,
  });
}
