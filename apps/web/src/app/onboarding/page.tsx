'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { Building2, Layers, ArrowRight, Check } from 'lucide-react';

// ─── Schemas ──────────────────────────────────────────────────────────────────

const orgSchema = z.object({
  name: z.string().min(2, 'At least 2 characters').max(80),
  slug: z
    .string()
    .min(2, 'At least 2 characters')
    .max(40)
    .regex(/^[a-z0-9-]+$/, 'Only lowercase letters, numbers, and hyphens'),
});

const workspaceSchema = z.object({
  name: z.string().min(2, 'At least 2 characters').max(80),
  slug: z
    .string()
    .min(2, 'At least 2 characters')
    .max(40)
    .regex(/^[a-z0-9-]+$/, 'Only lowercase letters, numbers, and hyphens'),
});

type OrgForm = z.infer<typeof orgSchema>;
type WorkspaceForm = z.infer<typeof workspaceSchema>;

function toSlug(value: string) {
  return value
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 40);
}

// ─── Step indicator ────────────────────────────────────────────────────────────

function Steps({ current }: { current: 1 | 2 }) {
  const steps = [
    { n: 1, label: 'Organization' },
    { n: 2, label: 'Workspace' },
  ];
  return (
    <ol className="flex items-center gap-0 mb-8">
      {steps.map((s, i) => (
        <li key={s.n} className="flex items-center">
          <div className="flex items-center gap-2">
            <span
              className={[
                'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors',
                current > s.n
                  ? 'bg-brand-600 border-brand-600 text-white'
                  : current === s.n
                  ? 'border-brand-600 text-brand-600'
                  : 'border-gray-300 text-gray-400',
              ].join(' ')}
            >
              {current > s.n ? <Check size={13} /> : s.n}
            </span>
            <span
              className={[
                'text-sm font-medium',
                current >= s.n ? 'text-gray-900' : 'text-gray-400',
              ].join(' ')}
            >
              {s.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div
              className={[
                'w-12 h-0.5 mx-3 transition-colors',
                current > 1 ? 'bg-brand-600' : 'bg-gray-200',
              ].join(' ')}
            />
          )}
        </li>
      ))}
    </ol>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function OnboardingPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [step, setStep] = useState<1 | 2>(1);
  const [createdOrg, setCreatedOrg] = useState<{ id: string; slug: string } | null>(null);

  // ── Step 1: create org ──────────────────────────────────────────────────────
  const orgForm = useForm<OrgForm>({
    resolver: zodResolver(orgSchema),
    defaultValues: { name: '', slug: '' },
  });

  const orgMutation = useMutation({
    mutationFn: async (dto: OrgForm) => {
      const { data } = await api.post('/organizations', dto);
      return data.data as { id: string; slug: string };
    },
    onSuccess: (org) => {
      setCreatedOrg(org);
      setStep(2);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message ?? 'Could not create organization';
      const detail = Array.isArray(msg) ? msg[0] : msg;
      const hint = err?.response?.status === 409 ? ' Try a different slug.' : '';
      toast({ type: 'error', message: detail + hint });
    },
  });

  function handleOrgNameChange(value: string) {
    orgForm.setValue('slug', toSlug(value));
  }

  // ── Step 2: create workspace ────────────────────────────────────────────────
  const wsForm = useForm<WorkspaceForm>({
    resolver: zodResolver(workspaceSchema),
    defaultValues: { name: '', slug: '' },
  });

  const wsMutation = useMutation({
    mutationFn: async (dto: WorkspaceForm) => {
      const { data } = await api.post(`/organizations/${createdOrg!.id}/workspaces`, dto);
      return data.data as { id: string; slug: string };
    },
    onSuccess: (ws) => {
      toast({ type: 'success', message: 'Workspace created! Welcome to DevTaskHub.' });
      queryClient.invalidateQueries({ queryKey: ['my-orgs'] });
      router.replace(`/${createdOrg!.slug}/${ws.slug}/projects`);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message ?? 'Could not create workspace';
      const detail = Array.isArray(msg) ? msg[0] : msg;
      // 409 = slug already taken — hint the user to change it
      const hint = err?.response?.status === 409 ? ' Try a different slug.' : '';
      toast({ type: 'error', message: detail + hint });
    },
  });

  function handleWsNameChange(value: string) {
    wsForm.setValue('slug', toSlug(value));
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <span className="text-brand-600 font-bold text-2xl tracking-tight">DevTaskHub</span>
          <h1 className="mt-2 text-xl font-semibold text-gray-900">Set up your account</h1>
          <p className="mt-1 text-sm text-gray-500">
            {step === 1
              ? 'First, create your organization — the top-level container for all your work.'
              : 'Now create a workspace inside your organization to hold projects and tasks.'}
          </p>
        </div>

        {/* Steps */}
        <Steps current={step} />

        {/* Card */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
          {/* ── Step 1 ──────────────────────────────────────────────────────── */}
          {step === 1 && (
            <form
              onSubmit={orgForm.handleSubmit((v) => orgMutation.mutate(v))}
              className="space-y-4"
            >
              <div className="flex items-center gap-2 mb-4">
                <Building2 size={18} className="text-brand-600" />
                <span className="font-semibold text-gray-800">Organization details</span>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-700">Organization name</label>
                <Input
                  {...orgForm.register('name', {
                    onChange: (e) => handleOrgNameChange(e.target.value),
                  })}
                  placeholder="Acme Corp"
                  autoFocus
                />
                {orgForm.formState.errors.name && (
                  <p className="text-xs text-red-500">{orgForm.formState.errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-700">URL slug</label>
                <div className="flex items-center gap-1">
                  <span className="text-sm text-gray-400 shrink-0">devtaskhub.app/</span>
                  <Input
                    {...orgForm.register('slug')}
                    placeholder="acme-corp"
                    className="font-mono"
                  />
                </div>
                {orgForm.formState.errors.slug && (
                  <p className="text-xs text-red-500">{orgForm.formState.errors.slug.message}</p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full flex items-center justify-center gap-2"
                disabled={orgMutation.isPending}
              >
                {orgMutation.isPending ? 'Creating…' : 'Continue'}
                {!orgMutation.isPending && <ArrowRight size={15} />}
              </Button>
            </form>
          )}

          {/* ── Step 2 ──────────────────────────────────────────────────────── */}
          {step === 2 && (
            <form
              onSubmit={wsForm.handleSubmit((v) => wsMutation.mutate(v))}
              className="space-y-4"
            >
              <div className="flex items-center gap-2 mb-4">
                <Layers size={18} className="text-brand-600" />
                <span className="font-semibold text-gray-800">Workspace details</span>
              </div>

              <div className="rounded-lg bg-brand-50 border border-brand-100 px-3 py-2 text-sm text-brand-700 mb-2">
                Organization <strong>{createdOrg?.slug}</strong> created successfully.
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-700">Workspace name</label>
                <Input
                  {...wsForm.register('name', {
                    onChange: (e) => handleWsNameChange(e.target.value),
                  })}
                  placeholder="Engineering"
                  autoFocus
                />
                {wsForm.formState.errors.name && (
                  <p className="text-xs text-red-500">{wsForm.formState.errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-gray-700">URL slug</label>
                <div className="flex items-center gap-1">
                  <span className="text-sm text-gray-400 shrink-0 truncate max-w-[140px]">
                    …/{createdOrg?.slug}/
                  </span>
                  <Input
                    {...wsForm.register('slug')}
                    placeholder="engineering"
                    className="font-mono"
                  />
                </div>
                {wsForm.formState.errors.slug && (
                  <p className="text-xs text-red-500">{wsForm.formState.errors.slug.message}</p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full flex items-center justify-center gap-2"
                disabled={wsMutation.isPending}
              >
                {wsMutation.isPending ? 'Setting up…' : 'Finish setup'}
                {!wsMutation.isPending && <ArrowRight size={15} />}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
