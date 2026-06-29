'use client';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { OrgWorkspaceContext, type OrgData } from '@/context/org-workspace-context';
import { useAuthStore } from '@/store/auth.store';

export default function OrgLayout({ children }: { children: React.ReactNode }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const accessToken = useAuthStore((s) => s.accessToken);

  const { data: orgs } = useQuery({
    queryKey: ['my-orgs'],
    queryFn: async () => {
      const { data } = await api.get('/organizations');
      return data.data as OrgData[];
    },
    enabled: !!accessToken,
  });

  // Find org by slug from the already-fetched list (avoids an extra endpoint)
  const org = orgs?.find((o) => o.slug === orgSlug) ?? null;

  return (
    <OrgWorkspaceContext.Provider value={{ org, workspace: null }}>
      {children}
    </OrgWorkspaceContext.Provider>
  );
}
