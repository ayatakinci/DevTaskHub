'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Filter, Search, Users, Plus } from 'lucide-react';
import { KanbanBoard } from '@/components/kanban/kanban-board';
import { TaskDetailSheet } from '@/components/tasks/task-detail-sheet';
import { useTasks, useUpdateTask, useCreateTask, type Task, type TaskStatus } from '@/hooks/useTasks';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';

// ─── Board loading skeleton ───────────────────────────────────────────────────

function BoardSkeleton() {
  return (
    <div className="flex gap-4 h-full">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="w-72 shrink-0 space-y-2">
          <div className="h-5 bg-gray-200 rounded-full animate-pulse w-24 mb-3" />
          {Array.from({ length: i < 3 ? 3 : 1 }).map((_, j) => (
            <div
              key={j}
              className="h-20 bg-gray-100 rounded-xl animate-pulse"
              style={{ animationDelay: `${(i * 3 + j) * 80}ms` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function BoardPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const { data: allTasks = [], isLoading, error } = useTasks(projectId);
  const updateTask = useUpdateTask(projectId);
  const createTask = useCreateTask(projectId);

  const tasks = search.trim()
    ? allTasks.filter((t) => t.title.toLowerCase().includes(search.toLowerCase()))
    : allTasks;

  async function handleStatusChange(taskId: string, newStatus: TaskStatus) {
    try {
      await updateTask.mutateAsync({ id: taskId, status: newStatus });
    } catch {
      toast({ type: 'error', message: 'Failed to move task — change reverted' });
    }
  }

  async function handleAddTask(status: TaskStatus, title: string) {
    try {
      await createTask.mutateAsync({ title, status });
      toast({ type: 'success', message: `Task "${title}" added`, duration: 2500 });
    } catch {
      toast({ type: 'error', message: 'Failed to create task' });
    }
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-center p-8">
        <div className="text-red-400 text-4xl">⚠</div>
        <p className="text-base font-semibold text-gray-700">Failed to load board</p>
        <p className="text-sm text-gray-500">Check your connection and refresh the page</p>
        <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 lg:px-6 py-3 border-b border-gray-200 bg-white shrink-0 flex-wrap gap-y-2">
        {/* Search */}
        <div className="relative w-52">
          <Search
            size={13}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
            aria-hidden
          />
          <input
            type="search"
            placeholder="Filter tasks…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Filter tasks by title"
            className="w-full h-8 pl-8 pr-3 text-sm border border-gray-200 rounded-lg
                       focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent
                       placeholder:text-gray-400"
          />
        </div>

        <Button variant="ghost" size="sm" aria-label="Filter by criteria">
          <Filter size={13} aria-hidden />
          <span className="hidden sm:inline">Filter</span>
        </Button>
        <Button variant="ghost" size="sm" aria-label="Filter by assignee">
          <Users size={13} aria-hidden />
          <span className="hidden sm:inline">Assignee</span>
        </Button>

        <div className="ml-auto flex items-center gap-2">
          {search.trim() ? (
            <Badge variant="info">{tasks.length} / {allTasks.length}</Badge>
          ) : (
            <Badge variant="info">{allTasks.length} tasks</Badge>
          )}
          {(updateTask.isPending || createTask.isPending) && (
            <Badge variant="warning">Saving…</Badge>
          )}
        </div>
      </div>

      {/* Board area */}
      <div className="flex-1 overflow-hidden">
        <div className="h-full overflow-x-auto">
          <div className="min-h-full p-4 lg:p-6">
            {isLoading ? (
              <BoardSkeleton />
            ) : allTasks.length === 0 && !search ? (
              /* Board empty state */
              <div className="flex flex-col items-center justify-center h-64 text-center">
                <div className="text-5xl mb-4">📋</div>
                <h3 className="text-base font-semibold text-gray-600 mb-1">No tasks yet</h3>
                <p className="text-sm text-gray-400 mb-4">
                  Add your first task using the &quot;+&quot; button in any column
                </p>
              </div>
            ) : tasks.length === 0 && search ? (
              /* Search empty state */
              <div className="flex flex-col items-center justify-center h-64 text-center">
                <Search size={40} className="text-gray-300 mb-3" />
                <h3 className="text-base font-semibold text-gray-600 mb-1">No tasks match</h3>
                <p className="text-sm text-gray-400">
                  No tasks found for &quot;{search}&quot;
                </p>
              </div>
            ) : (
              <KanbanBoard
                tasks={tasks}
                onStatusChange={handleStatusChange}
                onTaskClick={(task) => setSelectedTaskId(task.id)}
                onAddTask={handleAddTask}
              />
            )}
          </div>
        </div>
      </div>

      {/* Task detail slide-over */}
      <TaskDetailSheet
        taskId={selectedTaskId}
        projectId={projectId}
        open={!!selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
      />
    </div>
  );
}
