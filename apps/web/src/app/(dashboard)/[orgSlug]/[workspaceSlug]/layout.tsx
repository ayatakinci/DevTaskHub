'use client';
import { useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import {
  OrgWorkspaceContext,
  type OrgData,
  type WorkspaceData,
} from '@/context/org-workspace-context';
import { useNavStore } from '@/store/nav.store';
import { useAuthStore } from '@/store/auth.store';

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { orgSlug, workspaceSlug } = useParams<{ orgSlug: string; workspaceSlug: string }>();
  const setNav = useNavStore((s) => s.setNav);
  const accessToken = useAuthStore((s) => s.accessToken);

  const { data: orgs } = useQuery({
    queryKey: ['my-orgs'],
    queryFn: async () => {
      const { data } = await api.get('/organizations');
      return data.data as OrgData[];
    },
    enabled: !!accessToken,
    staleTime: 0,
  });

  const org = orgs?.find((o) => o.slug === orgSlug) ?? null;

  const { data: workspace } = useQuery({
    queryKey: ['workspace', org?.id, workspaceSlug],
    queryFn: async () => {
      const { data } = await api.get(`/organizations/${org!.id}/workspaces/${workspaceSlug}`);
      return data.data as WorkspaceData;
    },
    enabled: !!org?.id && !!workspaceSlug,
  });

  // Sync resolved IDs into the nav store so parent layouts can read them
  useEffect(() => {
    if (org && workspace) {
      setNav({
        orgId: org.id,
        orgSlug: org.slug,
        workspaceId: workspace.id,
        workspaceSlug: workspace.slug,
      });
    }
  }, [org, workspace, setNav]);

  return (
    <OrgWorkspaceContext.Provider value={{ org: org ?? null, workspace: workspace ?? null }}>
      {children}
    </OrgWorkspaceContext.Provider>
  );
}
