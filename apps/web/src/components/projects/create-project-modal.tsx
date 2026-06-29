'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useCreateProject } from '@/hooks/useProjects';
import { useToast } from '@/components/ui/toast';

const schema = z.object({
  name: z.string().min(1, 'Project name is required').max(120),
  key: z
    .string()
    .min(2, 'Key must be 2–10 characters')
    .max(10)
    .regex(/^[A-Z][A-Z0-9]*$/, 'Use uppercase letters and numbers only (e.g. WEB, API2)'),
  description: z.string().max(500).optional(),
});
type FormValues = z.infer<typeof schema>;

interface CreateProjectModalProps {
  workspaceId: string;
  open: boolean;
  onClose: () => void;
  onCreated?: (projectId: string) => void;
}

export function CreateProjectModal({
  workspaceId,
  open,
  onClose,
  onCreated,
}: CreateProjectModalProps) {
  const { toast } = useToast();
  const createProject = useCreateProject(workspaceId);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const nameValue = watch('name', '');

  // Auto-derive key from name (first letters of each word, uppercased, max 6 chars)
  function deriveKey(name: string) {
    return name
      .split(/\s+/)
      .map((w) => w[0] ?? '')
      .join('')
      .toUpperCase()
      .slice(0, 6);
  }

  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    const name = e.target.value;
    setValue('key', deriveKey(name), { shouldValidate: false });
  }

  async function onSubmit(values: FormValues) {
    try {
      const project = await createProject.mutateAsync(values);
      toast({ type: 'success', message: `Project "${project.name}" created` });
      reset();
      onClose();
      onCreated?.(project.id);
    } catch (err: any) {
      const msg = err?.response?.data?.error ?? 'Failed to create project';
      toast({ type: 'error', message: msg });
    }
  }

  return (
    <Modal open={open} onClose={() => { reset(); onClose(); }} title="New Project">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Project name"
          placeholder="e.g. Mobile App, Backend API"
          error={errors.name?.message}
          {...register('name', { onChange: handleNameChange })}
          autoFocus
        />

        <Input
          label="Project key"
          placeholder="e.g. MOB, API"
          error={errors.key?.message}
          {...register('key', {
            onChange: (e) => {
              e.target.value = e.target.value.toUpperCase();
            },
          })}
        />
        <p className="text-xs text-gray-400 -mt-2">
          Used as a prefix for task numbers (e.g. {watch('key') || 'KEY'}-1)
        </p>

        <div>
          <label className="text-sm font-medium text-gray-700 block mb-1">
            Description <span className="text-gray-400 font-normal">(optional)</span>
          </label>
          <textarea
            {...register('description')}
            rows={3}
            placeholder="What is this project about?"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm
                       focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent
                       placeholder:text-gray-400 resize-none"
          />
          {errors.description && (
            <p className="text-xs text-red-600 mt-1">{errors.description.message}</p>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => { reset(); onClose(); }}
          >
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={createProject.isPending}>
            {createProject.isPending && <Loader2 size={14} className="animate-spin" />}
            Create project
          </Button>
        </div>
      </form>
    </Modal>
  );
}
