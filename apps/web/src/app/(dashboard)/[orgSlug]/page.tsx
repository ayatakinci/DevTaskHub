'use client';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Building2, Layers, Plus, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';
import { useOrgWorkspace } from '@/context/org-workspace-context';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface Workspace {
  id: string;
  slug: string;
  name: string;
}

export default function OrgOverviewPage() {
  const router = useRouter();
  const { org } = useOrgWorkspace();

  const { data: workspaces = [], isLoading } = useQuery<Workspace[]>({
    queryKey: ['workspaces', org?.id],
    queryFn: async () => {
      const { data } = await api.get(`/organizations/${org!.id}/workspaces`);
      return data.data;
    },
    enabled: !!org?.id,
  });

  return (
    <div className="p-6 lg:p-8 max-w-4xl">
      {/* Header */}
      <div className="flex items-start gap-4 mb-8">
        <div className="w-12 h-12 rounded-xl bg-brand-600 flex items-center justify-center text-white font-bold text-xl shrink-0">
          {org?.name?.[0]?.toUpperCase() ?? '?'}
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">{org?.name ?? '…'}</h1>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-sm text-gray-500">{org?.slug}</span>
            <Badge variant="info">{org?.plan ?? 'free'}</Badge>
          </div>
        </div>
      </div>

      {/* Workspaces */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wider flex items-center gap-2">
            <Layers size={14} />
            Workspaces
          </h2>
        </div>

        {isLoading && (
          <div className="space-y-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-gray-100 animate-pulse" />
            ))}
          </div>
        )}

        {!isLoading && workspaces.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-200 p-8 text-center">
            <Layers size={32} className="text-gray-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">No workspaces yet</p>
            <p className="text-xs text-gray-400 mt-1">Create a workspace to start organising projects</p>
          </div>
        )}

        {!isLoading && workspaces.length > 0 && (
          <div className="space-y-2">
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                onClick={() => router.push(`/${org!.slug}/${ws.slug}/projects`)}
                className="w-full flex items-center justify-between p-4 rounded-xl border border-gray-200
                           bg-white hover:border-brand-300 hover:shadow-sm transition-all text-left group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-brand-50 flex items-center justify-center">
                    <Layers size={15} className="text-brand-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{ws.name}</p>
                    <p className="text-xs text-gray-400">{ws.slug}</p>
                  </div>
                </div>
                <ArrowRight
                  size={15}
                  className="text-gray-300 group-hover:text-brand-500 transition-colors"
                />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Org info card */}
      <section className="mt-8 rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center gap-2 mb-4">
          <Building2 size={15} className="text-gray-500" />
          <h2 className="text-sm font-semibold text-gray-700">Organization details</h2>
        </div>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-gray-500">Name</dt>
            <dd className="font-medium text-gray-900">{org?.name ?? '—'}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-gray-500">Slug</dt>
            <dd className="font-mono text-gray-700">{org?.slug ?? '—'}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-gray-500">Plan</dt>
            <dd><Badge variant="info">{org?.plan ?? 'free'}</Badge></dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-gray-500">Workspaces</dt>
            <dd className="font-medium text-gray-900">{workspaces.length}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
