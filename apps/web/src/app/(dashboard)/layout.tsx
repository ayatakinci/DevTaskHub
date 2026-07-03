'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Sidebar } from '@/components/layout/sidebar';
import { Menu } from 'lucide-react';
import { useProjects } from '@/hooks/useProjects';
import { useNavStore } from '@/store/nav.store';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Route params give us the slugs; the nav store (written by workspace layout) gives us IDs.
  const params = useParams<{ orgSlug?: string; workspaceSlug?: string }>();
  const navOrgSlug = useNavStore((s) => s.orgSlug);
  // On routes without [orgSlug] in the URL (e.g. /notifications), fall back to the
  // last slug written by the workspace layout so sidebar links like /settings don't
  // produce a protocol-relative URL (//settings → http://settings/).
  const orgSlug = params?.orgSlug || navOrgSlug || '';
  const workspaceSlug = params?.workspaceSlug ?? '';
  const workspaceId = useNavStore((s) => s.workspaceId);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Projects are loaded here so the sidebar always has them.
  // enabled:false when workspaceId is empty (non-workspace routes).
  const { data: projects = [] } = useProjects(workspaceId);

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar — off-screen on mobile, always visible on desktop */}
      <div
        className={[
          'fixed inset-y-0 left-0 z-40',
          'lg:static lg:z-auto',
          'transition-transform duration-200 ease-out',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        ].join(' ')}
      >
        <Sidebar
          orgSlug={orgSlug}
          workspaceSlug={workspaceSlug || undefined}
          projects={projects.filter((p) => p.status === 'active')}
          onClose={() => setSidebarOpen(false)}
        />
      </div>

      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Mobile top bar */}
        <header
          className="lg:hidden h-14 border-b border-gray-200 bg-white
                     flex items-center px-4 gap-3 shrink-0"
        >
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            aria-label="Open navigation"
          >
            <Menu size={20} aria-hidden />
          </button>
          <span className="text-sm font-semibold text-gray-700">DevTaskHub</span>
        </header>

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
