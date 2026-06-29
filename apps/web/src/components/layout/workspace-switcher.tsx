'use client';
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { ChevronDown, Check, Plus, Layers } from 'lucide-react';
import { clsx } from 'clsx';

interface Org {
  id: string;
  slug: string;
  name: string;
  plan: string;
}

interface Workspace {
  id: string;
  slug: string;
  name: string;
}

interface Props {
  orgSlug: string;
  workspaceSlug?: string;
}

export function WorkspaceSwitcher({ orgSlug, workspaceSlug }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const { data: orgs = [] } = useQuery<Org[]>({
    queryKey: ['my-orgs'],
    queryFn: async () => {
      const { data } = await api.get('/organizations');
      return data.data;
    },
  });

  const currentOrg = orgs.find((o) => o.slug === orgSlug) ?? null;

  const { data: workspaces = [] } = useQuery<Workspace[]>({
    queryKey: ['workspaces', currentOrg?.id],
    queryFn: async () => {
      const { data } = await api.get(`/organizations/${currentOrg!.id}/workspaces`);
      return data.data;
    },
    enabled: !!currentOrg?.id,
  });

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Close on Escape
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  function navigateToWorkspace(org: Org, ws: Workspace) {
    setOpen(false);
    router.push(`/${org.slug}/${ws.slug}/projects`);
  }

  function navigateToOrg(org: Org) {
    setOpen(false);
    router.push(`/${org.slug}`);
  }

  const displayName = currentOrg?.name ?? orgSlug;
  const wsDisplayName = workspaces.find((w) => w.slug === workspaceSlug)?.name ?? workspaceSlug;

  return (
    <div ref={ref} className="relative px-3 pt-3 pb-1">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg
                   hover:bg-gray-100 text-sm font-medium text-gray-700 transition-colors
                   focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        aria-label="Switch organization or workspace"
        aria-expanded={open}
        aria-haspopup="true"
      >
        <span
          className="w-6 h-6 rounded bg-brand-500 text-white text-xs font-bold flex items-center justify-center shrink-0"
          aria-hidden
        >
          {displayName[0]?.toUpperCase()}
        </span>
        <div className="flex-1 min-w-0 text-left">
          <div className="truncate text-sm font-semibold text-gray-800">{displayName}</div>
          {wsDisplayName && (
            <div className="truncate text-xs text-gray-400">{wsDisplayName}</div>
          )}
        </div>
        <ChevronDown
          size={13}
          className={clsx('text-gray-400 shrink-0 transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>

      {open && (
        <div
          className="absolute left-3 right-3 top-full mt-1 z-50 bg-white border border-gray-200
                     rounded-xl shadow-lg py-1 max-h-72 overflow-y-auto"
          role="menu"
        >
          {orgs.map((org) => {
            const isCurrentOrg = org.slug === orgSlug;
            const orgWorkspaces = isCurrentOrg ? workspaces : [];

            return (
              <div key={org.id}>
                {/* Org header row */}
                <button
                  role="menuitem"
                  onClick={() => navigateToOrg(org)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-gray-50 transition-colors"
                >
                  <span
                    className="w-5 h-5 rounded bg-brand-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                    aria-hidden
                  >
                    {org.name[0]?.toUpperCase()}
                  </span>
                  <span className="flex-1 text-left font-medium text-gray-800 truncate">
                    {org.name}
                  </span>
                  <span className="text-[10px] uppercase tracking-wide text-gray-400 font-mono">
                    {org.plan}
                  </span>
                </button>

                {/* Workspaces under this org */}
                {isCurrentOrg && orgWorkspaces.length > 0 && (
                  <div className="pl-4 pb-1">
                    {orgWorkspaces.map((ws) => {
                      const isActive = ws.slug === workspaceSlug;
                      return (
                        <button
                          key={ws.id}
                          role="menuitem"
                          onClick={() => navigateToWorkspace(org, ws)}
                          className={clsx(
                            'w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors',
                            isActive
                              ? 'text-brand-700 bg-brand-50 font-medium'
                              : 'text-gray-600 hover:bg-gray-100',
                          )}
                        >
                          <Layers size={13} className="shrink-0 text-gray-400" aria-hidden />
                          <span className="flex-1 text-left truncate">{ws.name}</span>
                          {isActive && (
                            <Check size={12} className="text-brand-600 shrink-0" aria-hidden />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Separator between orgs */}
                {orgs.indexOf(org) < orgs.length - 1 && (
                  <hr className="my-1 border-gray-100" />
                )}
              </div>
            );
          })}

          {/* Create new org */}
          <hr className="my-1 border-gray-100" />
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              router.push('/onboarding');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-500
                       hover:bg-gray-50 hover:text-brand-600 transition-colors"
          >
            <Plus size={14} aria-hidden />
            <span>New organization</span>
          </button>
        </div>
      )}
    </div>
  );
}
