'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { clsx } from 'clsx';
import {
  LayoutDashboard,
  FolderKanban,
  BarChart2,
  Bell,
  Settings,
  LogOut,
  Plus,
  X,
  ExternalLink,
  Search,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { WorkspaceSwitcher } from '@/components/layout/workspace-switcher';
import { useAuthStore } from '@/store/auth.store';
import { useLogout } from '@/hooks/useAuth';
import type { Project } from '@/hooks/useProjects';

interface SidebarProps {
  orgSlug: string;
  workspaceSlug?: string;
  projects?: Pick<Project, 'id' | 'name' | 'key'>[];
  onClose?: () => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  external?: boolean;
}

export function Sidebar({ orgSlug, workspaceSlug, projects = [], onClose }: SidebarProps) {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const base = workspaceSlug ? `/${orgSlug}/${workspaceSlug}` : `/${orgSlug}`;

  const navItems: NavItem[] = [
    {
      label: 'Overview',
      href: `/${orgSlug}`,
      icon: <LayoutDashboard size={15} aria-hidden />,
    },
    ...(workspaceSlug
      ? [
          {
            label: 'Projects',
            href: `${base}/projects`,
            icon: <FolderKanban size={15} aria-hidden />,
          },
          {
            label: 'Analytics',
            href: `${base}/analytics`,
            icon: <BarChart2 size={15} aria-hidden />,
          },
          {
            label: 'Partner View',
            href: `${base}/partner-view`,
            icon: <ExternalLink size={15} aria-hidden />,
          },
        ]
      : []),
    {
      label: 'Notifications',
      href: `/notifications`,
      icon: <Bell size={15} aria-hidden />,
    },
    {
      label: 'Settings',
      href: `/${orgSlug}/settings`,
      icon: <Settings size={15} aria-hidden />,
    },
  ];

  function isActive(href: string) {
    if (href === `/${orgSlug}`) return pathname === href;
    return pathname.startsWith(href);
  }

  return (
    <aside
      className="flex flex-col h-full w-64 border-r border-gray-200 bg-white shrink-0"
      aria-label="Primary navigation"
    >
      {/* Logo + close button (mobile) */}
      <div className="h-14 flex items-center justify-between px-4 border-b border-gray-200">
        <Link
          href="/"
          className="text-brand-600 font-bold text-lg tracking-tight hover:text-brand-700 transition-colors"
        >
          DevTaskHub
        </Link>
        {onClose && (
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:bg-gray-100
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            aria-label="Close navigation"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Org/workspace switcher */}
      {orgSlug && (
        <WorkspaceSwitcher orgSlug={orgSlug} workspaceSlug={workspaceSlug} />
      )}

      {/* Search shortcut */}
      {workspaceSlug && (
        <div className="px-3 py-1.5">
          <button
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-gray-200
                       text-sm text-gray-400 hover:border-brand-300 hover:text-gray-600 transition-colors
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            aria-label="Search tasks and projects"
          >
            <Search size={13} aria-hidden />
            <span className="flex-1 text-left text-xs">Search…</span>
            <kbd className="text-[10px] bg-gray-100 px-1.5 py-0.5 rounded font-mono text-gray-400">
              ⌘K
            </kbd>
          </button>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto" aria-label="Workspace navigation">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClose}
            className={clsx(
              'flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
              isActive(item.href)
                ? 'bg-brand-50 text-brand-700 font-semibold'
                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900',
            )}
            aria-current={isActive(item.href) ? 'page' : undefined}
          >
            {item.icon}
            {item.label}
          </Link>
        ))}

        {/* Project shortcuts */}
        {workspaceSlug && projects.length > 0 && (
          <div className="pt-4">
            <div className="flex items-center justify-between px-2.5 pb-1.5">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Projects
              </span>
              <Link
                href={`${base}/projects`}
                onClick={onClose}
                className="p-0.5 rounded text-gray-400 hover:text-brand-600 transition-colors
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                aria-label="View all projects"
              >
                <Plus size={13} aria-hidden />
              </Link>
            </div>
            {projects.slice(0, 6).map((p) => (
              <Link
                key={p.id}
                href={`${base}/projects/${p.id}/board`}
                onClick={onClose}
                className={clsx(
                  'flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                  pathname.includes(p.id)
                    ? 'bg-brand-50 text-brand-700 font-semibold'
                    : 'text-gray-600 hover:bg-gray-100',
                )}
                aria-current={pathname.includes(p.id) ? 'page' : undefined}
              >
                <span className="text-[10px] font-mono bg-gray-100 px-1.5 py-0.5 rounded shrink-0">
                  {p.key}
                </span>
                <span className="truncate">{p.name}</span>
              </Link>
            ))}
            {projects.length > 6 && (
              <Link
                href={`${base}/projects`}
                onClick={onClose}
                className="px-2.5 py-1.5 text-xs text-gray-400 hover:text-brand-600 block transition-colors"
              >
                +{projects.length - 6} more
              </Link>
            )}
          </div>
        )}
      </nav>

      {/* User footer */}
      <div className="border-t border-gray-200 p-3">
        <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg">
          <Avatar
            name={user ? `${user.firstName} ${user.lastName}` : ''}
            size="sm"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-700 truncate">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="text-xs text-gray-400 truncate">{user?.email}</p>
          </div>
          <button
            onClick={logout}
            className="text-gray-400 hover:text-gray-700 transition-colors p-1 rounded
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={15} aria-hidden />
          </button>
        </div>
      </div>
    </aside>
  );
}
