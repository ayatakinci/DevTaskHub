'use client';
import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, FolderKanban, BarChart2, Archive } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CreateProjectModal } from '@/components/projects/create-project-modal';
import { useProjects, useArchiveProject } from '@/hooks/useProjects';
import { useWorkspaceId } from '@/context/org-workspace-context';
import { useToast } from '@/components/ui/toast';

// ─── Skeleton ────────────────────────────────────────────────────────────────

function ProjectSkeleton() {
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-5 space-y-3 animate-pulse">
      <div className="flex justify-between">
        <div className="h-5 w-12 bg-gray-200 rounded" />
        <div className="h-5 w-16 bg-gray-100 rounded-full" />
      </div>
      <div className="h-5 w-2/3 bg-gray-200 rounded" />
      <div className="h-3 w-full bg-gray-100 rounded" />
      <div className="h-3 w-4/5 bg-gray-100 rounded" />
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function ProjectsPage() {
  const { orgSlug, workspaceSlug } = useParams<{ orgSlug: string; workspaceSlug: string }>();
  const router = useRouter();
  const workspaceId = useWorkspaceId();
  const { toast } = useToast();
  const [showCreate, setShowCreate] = useState(false);

  const { data: projects, isLoading, error } = useProjects(workspaceId);
  const archiveProject = useArchiveProject(workspaceId);

  async function handleArchive(e: React.MouseEvent, projectId: string, name: string) {
    e.preventDefault(); // don't navigate into project card
    if (!confirm(`Archive "${name}"? Active tasks will be preserved.`)) return;
    try {
      await archiveProject.mutateAsync(projectId);
      toast({ type: 'success', message: `"${name}" archived` });
    } catch {
      toast({ type: 'error', message: 'Failed to archive project' });
    }
  }

  const activeProjects = projects?.filter((p) => p.status === 'active') ?? [];
  const archivedProjects = projects?.filter((p) => p.status === 'archived') ?? [];

  return (
    <div className="p-6 lg:p-8 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Projects</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage projects in this workspace</p>
        </div>
        <Button
          size="sm"
          onClick={() => setShowCreate(true)}
          disabled={!workspaceId}
        >
          <Plus size={14} />
          New project
        </Button>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <ProjectSkeleton key={i} />)}
        </div>
      )}

      {/* Error */}
      {error && !isLoading && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="text-red-400 mb-3">
            <FolderKanban size={40} />
          </div>
          <h3 className="text-base font-semibold text-gray-600">Failed to load projects</h3>
          <p className="text-sm text-gray-400 mt-1">Check your connection and try again</p>
        </div>
      )}

      {/* Empty */}
      {!isLoading && !error && activeProjects.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <FolderKanban size={48} className="text-gray-200 mb-4" />
          <h3 className="text-base font-semibold text-gray-600">No projects yet</h3>
          <p className="text-sm text-gray-400 mt-1 mb-5">
            Create your first project to start tracking tasks
          </p>
          <Button size="sm" onClick={() => setShowCreate(true)} disabled={!workspaceId}>
            <Plus size={14} /> Create project
          </Button>
        </div>
      )}

      {/* Active projects grid */}
      {!isLoading && activeProjects.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
          {activeProjects.map((project) => (
            <Link
              key={project.id}
              href={`/${orgSlug}/${workspaceSlug}/projects/${project.id}/board`}
              className="group block rounded-xl border border-gray-200 bg-white p-5
                         hover:border-brand-300 hover:shadow-card-hover transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <span className="font-mono text-xs bg-brand-50 text-brand-600 px-2 py-0.5 rounded font-medium">
                  {project.key}
                </span>
                <div className="flex items-center gap-2">
                  <Badge variant="success">active</Badge>
                  <button
                    onClick={(e) => handleArchive(e, project.id, project.name)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded
                               text-gray-400 hover:text-gray-600 focus-visible:opacity-100
                               focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    title="Archive project"
                    aria-label={`Archive ${project.name}`}
                  >
                    <Archive size={13} />
                  </button>
                </div>
              </div>
              <h3 className="font-semibold text-gray-900 truncate">{project.name}</h3>
              {project.description && (
                <p className="text-sm text-gray-500 mt-1 line-clamp-2">{project.description}</p>
              )}
              <div className="flex items-center gap-3 mt-4 pt-3 border-t border-gray-100">
                <span className="flex items-center gap-1 text-xs text-gray-400 hover:text-brand-600">
                  <BarChart2 size={12} />
                  Board
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Archived section */}
      {archivedProjects.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
            Archived ({archivedProjects.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 opacity-60">
            {archivedProjects.map((project) => (
              <div key={project.id} className="rounded-xl border border-gray-200 bg-gray-50 p-5">
                <div className="flex items-start justify-between mb-3">
                  <span className="font-mono text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded">
                    {project.key}
                  </span>
                  <Badge variant="default">archived</Badge>
                </div>
                <h3 className="font-semibold text-gray-600 truncate">{project.name}</h3>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create project modal */}
      <CreateProjectModal
        workspaceId={workspaceId}
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(id) =>
          router.push(`/${orgSlug}/${workspaceSlug}/projects/${id}/board`)
        }
      />
    </div>
  );
}
