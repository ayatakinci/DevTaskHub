'use client';
import { createContext, useContext } from 'react';

export interface OrgData {
  id: string;
  slug: string;
  name: string;
  plan: string;
}

export interface WorkspaceData {
  id: string;
  slug: string;
  name: string;
  organizationId: string;
}

interface OrgWorkspaceContextValue {
  org: OrgData | null;
  workspace: WorkspaceData | null;
}

export const OrgWorkspaceContext = createContext<OrgWorkspaceContextValue>({
  org: null,
  workspace: null,
});

export function useOrgWorkspace() {
  return useContext(OrgWorkspaceContext);
}

/** Convenience accessor — throws if called outside a workspace route */
export function useWorkspaceId(): string {
  const { workspace } = useContext(OrgWorkspaceContext);
  if (!workspace) return '';
  return workspace.id;
}

export function useOrgId(): string {
  const { org } = useContext(OrgWorkspaceContext);
  if (!org) return '';
  return org.id;
}
