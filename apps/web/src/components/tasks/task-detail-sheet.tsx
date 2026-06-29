'use client';
import { useState, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, Send, Loader2, AlertCircle } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { type Task, type TaskStatus, type TaskPriority } from '@/hooks/useTasks';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { PriorityIcon } from '@/components/ui/priority-icon';
import { Avatar } from '@/components/ui/avatar';
import { useToast } from '@/components/ui/toast';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Comment {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; firstName: string; lastName: string; avatarUrl?: string };
}

interface TaskDetail extends Task {
  description?: string;
  comments?: Comment[];
  reporter?: { id: string; firstName: string; lastName: string };
}

// ─── Schemas ─────────────────────────────────────────────────────────────────

const editSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  status: z.enum(['backlog', 'todo', 'in_progress', 'in_review', 'done', 'cancelled']),
  priority: z.enum(['urgent', 'high', 'medium', 'low', 'none']),
});
type EditForm = z.infer<typeof editSchema>;

const commentSchema = z.object({ body: z.string().min(1) });
type CommentForm = z.infer<typeof commentSchema>;

// ─── Component ───────────────────────────────────────────────────────────────

interface TaskDetailSheetProps {
  taskId: string | null;
  projectId: string;
  open: boolean;
  onClose: () => void;
}

export function TaskDetailSheet({ taskId, projectId, open, onClose }: TaskDetailSheetProps) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);

  const { data: task, isLoading } = useQuery({
    queryKey: ['task', taskId],
    queryFn: async () => {
      const { data } = await api.get(`/projects/${projectId}/tasks/${taskId}`);
      return data.data as TaskDetail;
    },
    enabled: open && !!taskId,
  });

  // ── Edit form ──
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<EditForm>({
    resolver: zodResolver(editSchema),
    defaultValues: { title: '', description: '', status: 'backlog', priority: 'none' },
  });

  useEffect(() => {
    if (task) {
      reset({
        title: task.title,
        description: task.description ?? '',
        status: task.status,
        priority: task.priority,
      });
    }
  }, [task, reset]);

  const updateMutation = useMutation({
    mutationFn: async (payload: EditForm) => {
      const { data } = await api.patch(`/projects/${projectId}/tasks/${taskId}`, payload);
      return data.data as Task;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['task', taskId] });
      qc.invalidateQueries({ queryKey: ['tasks', projectId] });
      setIsEditing(false);
      toast({ type: 'success', message: 'Task updated' });
    },
    onError: () => toast({ type: 'error', message: 'Failed to update task' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await api.delete(`/projects/${projectId}/tasks/${taskId}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks', projectId] });
      toast({ type: 'success', message: 'Task deleted' });
      onClose();
    },
    onError: () => toast({ type: 'error', message: 'Failed to delete task' }),
  });

  // ── Comment form ──
  const {
    register: registerComment,
    handleSubmit: handleCommentSubmit,
    reset: resetComment,
    formState: { isSubmitting: isPostingComment },
  } = useForm<CommentForm>({ resolver: zodResolver(commentSchema) });

  const addComment = useMutation({
    mutationFn: async (payload: CommentForm) => {
      await api.post(`/tasks/${taskId}/comments`, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['task', taskId] });
      resetComment();
      toast({ type: 'success', message: 'Comment added', duration: 2000 });
    },
    onError: () => toast({ type: 'error', message: 'Failed to post comment' }),
  });

  const onSubmitEdit = handleSubmit((data) => updateMutation.mutate(data));
  const onSubmitComment = handleCommentSubmit((data) => addComment.mutate(data));

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />

        <Dialog.Content
          className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-xl bg-white shadow-2xl
                     flex flex-col
                     data-[state=open]:animate-in data-[state=closed]:animate-out
                     data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 shrink-0">
            <div className="flex items-center gap-2">
              {task && <Badge variant="info">{task.sequenceNumber}</Badge>}
              <Dialog.Title className="sr-only">Task Detail</Dialog.Title>
            </div>
            <div className="flex items-center gap-2">
              {!isEditing && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                >
                  Edit
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="text-red-500 hover:text-red-600"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
              >
                Delete
              </Button>
              <Dialog.Close asChild>
                <Button variant="ghost" size="sm" aria-label="Close task detail">
                  <X size={16} aria-hidden />
                </Button>
              </Dialog.Close>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto">
            {isLoading && (
              <div className="flex justify-center items-center h-32">
                <Loader2 className="animate-spin text-gray-400" size={24} />
              </div>
            )}

            {task && !isLoading && (
              <div className="px-6 py-5 space-y-6">
                {isEditing ? (
                  <form onSubmit={onSubmitEdit} className="space-y-4">
                    <div>
                      <Input
                        {...register('title')}
                        placeholder="Task title"
                        className="text-lg font-semibold"
                      />
                      {errors.title && (
                        <p className="text-xs text-red-500 mt-1">{errors.title.message}</p>
                      )}
                    </div>

                    <div>
                      <textarea
                        {...register('description')}
                        rows={4}
                        placeholder="Add a description…"
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm
                                   focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-gray-500 font-medium block mb-1">Status</label>
                        <select
                          {...register('status')}
                          className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm
                                     focus:outline-none focus:ring-2 focus:ring-brand-500"
                        >
                          {['backlog', 'todo', 'in_progress', 'in_review', 'done', 'cancelled'].map((s) => (
                            <option key={s} value={s}>{s.replace('_', ' ')}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 font-medium block mb-1">Priority</label>
                        <select
                          {...register('priority')}
                          className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm
                                     focus:outline-none focus:ring-2 focus:ring-brand-500"
                        >
                          {['urgent', 'high', 'medium', 'low', 'none'].map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {updateMutation.isError && (
                      <div className="flex items-center gap-2 text-red-600 text-sm">
                        <AlertCircle size={14} />
                        Failed to save. Try again.
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button
                        type="submit"
                        disabled={!isDirty || updateMutation.isPending}
                        size="sm"
                      >
                        {updateMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Save'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => { setIsEditing(false); reset(); }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div>
                      <h2 className="text-xl font-semibold text-gray-900">{task.title}</h2>
                      {task.description && (
                        <p className="mt-2 text-sm text-gray-600 whitespace-pre-wrap">{task.description}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-gray-500">Status</span>
                        <Badge variant="info">{task.status.replace('_', ' ')}</Badge>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-gray-500">Priority</span>
                        <PriorityIcon priority={task.priority} />
                      </div>
                      {task.dueDate && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-gray-500">Due</span>
                          <span className="text-xs font-medium">
                            {new Date(task.dueDate).toLocaleDateString()}
                          </span>
                        </div>
                      )}
                    </div>

                    {task.assignee && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500">Assignee</span>
                        <Avatar
                          name={`${task.assignee.firstName} ${task.assignee.lastName}`}
                          avatarUrl={task.assignee.avatarUrl}
                          size="sm"
                        />
                        <span className="text-sm">
                          {task.assignee.firstName} {task.assignee.lastName}
                        </span>
                      </div>
                    )}
                  </>
                )}

                {/* Comments */}
                <div className="border-t border-gray-100 pt-5">
                  <h3 className="text-sm font-semibold text-gray-700 mb-4">Comments</h3>

                  {task.comments && task.comments.length === 0 && (
                    <p className="text-sm text-gray-400 italic">No comments yet.</p>
                  )}

                  <div className="space-y-4">
                    {(task.comments ?? []).map((comment) => (
                      <div key={comment.id} className="flex gap-3">
                        <Avatar
                          name={`${comment.author.firstName} ${comment.author.lastName}`}
                          avatarUrl={comment.author.avatarUrl}
                          size="sm"
                        />
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-medium">
                              {comment.author.firstName} {comment.author.lastName}
                            </span>
                            <span className="text-xs text-gray-400">
                              {new Date(comment.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-sm text-gray-700 whitespace-pre-wrap">{comment.body}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* New comment form */}
                  <form onSubmit={onSubmitComment} className="mt-4 flex gap-2">
                    <textarea
                      {...registerComment('body')}
                      rows={2}
                      placeholder="Add a comment…"
                      className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm
                                 focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={isPostingComment || addComment.isPending}
                    >
                      {addComment.isPending
                        ? <Loader2 size={14} className="animate-spin" />
                        : <Send size={14} />}
                    </Button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
