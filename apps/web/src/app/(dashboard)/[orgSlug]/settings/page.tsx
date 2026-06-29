'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { useOrgWorkspace } from '@/context/org-workspace-context';
import { useToast } from '@/components/ui/toast';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { Settings, Building2, Layers, User, Shield } from 'lucide-react';

interface Workspace {
  id: string;
  slug: string;
  name: string;
}

const profileSchema = z.object({
  firstName: z.string().min(1, 'Required').max(60),
  lastName: z.string().min(1, 'Required').max(60),
});

type ProfileForm = z.infer<typeof profileSchema>;

function Section({ icon, title, children }: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="flex items-center gap-2.5 px-5 py-4 border-b border-gray-100">
        <span className="text-brand-600">{icon}</span>
        <h2 className="font-semibold text-gray-800 text-sm">{title}</h2>
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const { org } = useOrgWorkspace();

  // Workspaces in this org
  const { data: workspaces = [] } = useQuery<Workspace[]>({
    queryKey: ['workspaces', org?.id],
    queryFn: async () => {
      const { data } = await api.get(`/organizations/${org!.id}/workspaces`);
      return data.data;
    },
    enabled: !!org?.id,
  });

  // Profile form
  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
    },
  });

  const updateProfile = useMutation({
    mutationFn: async (dto: ProfileForm) => {
      const { data } = await api.patch('/users/me', dto);
      return data.data;
    },
    onSuccess: (updated) => {
      useAuthStore.setState((s) => ({ user: { ...s.user!, ...updated } }));
      toast({ type: 'success', message: 'Profile updated' });
      qc.invalidateQueries({ queryKey: ['me'] });
    },
    onError: () => toast({ type: 'error', message: 'Could not update profile' }),
  });

  const PLAN_LABELS: Record<string, string> = {
    free: 'Free',
    pro: 'Pro',
    enterprise: 'Enterprise',
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-2.5 mb-2">
        <Settings size={20} className="text-brand-600" />
        <h1 className="text-xl font-bold text-gray-900">Settings</h1>
      </div>

      {/* Profile */}
      <Section icon={<User size={16} />} title="Your Profile">
        <div className="flex items-center gap-3 mb-4">
          <Avatar
            name={user ? `${user.firstName} ${user.lastName}` : ''}
            size="lg"
          />
          <div>
            <p className="font-medium text-gray-800">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="text-sm text-gray-400">{user?.email}</p>
          </div>
        </div>

        <form
          onSubmit={profileForm.handleSubmit((v) => updateProfile.mutate(v))}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-600">First name</label>
              <Input {...profileForm.register('firstName')} />
              {profileForm.formState.errors.firstName && (
                <p className="text-xs text-red-500">
                  {profileForm.formState.errors.firstName.message}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-600">Last name</label>
              <Input {...profileForm.register('lastName')} />
              {profileForm.formState.errors.lastName && (
                <p className="text-xs text-red-500">
                  {profileForm.formState.errors.lastName.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-600">Email</label>
            <Input value={user?.email ?? ''} disabled className="bg-gray-50 text-gray-400" />
            <p className="text-xs text-gray-400">Email changes are not supported yet.</p>
          </div>

          <Button
            type="submit"
            disabled={updateProfile.isPending || !profileForm.formState.isDirty}
            className="text-sm"
          >
            {updateProfile.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </form>
      </Section>

      {/* Organization */}
      <Section icon={<Building2 size={16} />} title="Organization">
        {org ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-brand-500 text-white text-sm font-bold flex items-center justify-center">
                {org.name[0]?.toUpperCase()}
              </span>
              <div>
                <p className="font-semibold text-gray-800">{org.name}</p>
                <p className="text-xs text-gray-400 font-mono">{org.slug}</p>
              </div>
              <span className="ml-auto text-xs bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full font-medium">
                {PLAN_LABELS[org.plan] ?? org.plan}
              </span>
            </div>

            <div className="bg-gray-50 rounded-lg px-3 py-2 text-xs text-gray-500 space-y-1">
              <div className="flex justify-between">
                <span>Organization ID</span>
                <span className="font-mono text-gray-400">{org.id.slice(0, 8)}…</span>
              </div>
              <div className="flex justify-between">
                <span>URL slug</span>
                <span className="font-mono text-gray-600">{org.slug}</span>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-gray-400">Navigate to an org to see its details.</p>
        )}
      </Section>

      {/* Workspaces */}
      <Section icon={<Layers size={16} />} title="Workspaces">
        {workspaces.length === 0 ? (
          <p className="text-sm text-gray-400">No workspaces in this organization.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {workspaces.map((ws) => (
              <li key={ws.id} className="flex items-center gap-2.5 py-2.5">
                <Layers size={14} className="text-gray-400 shrink-0" aria-hidden />
                <span className="flex-1 text-sm text-gray-700 font-medium">{ws.name}</span>
                <span className="text-xs font-mono text-gray-400">{ws.slug}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* Danger Zone */}
      <Section icon={<Shield size={16} />} title="Danger Zone">
        <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3">
          <p className="text-sm text-red-700 font-medium">Delete organization</p>
          <p className="text-xs text-red-500 mt-0.5 mb-3">
            This will permanently delete the organization, all workspaces, projects, and tasks.
            This action cannot be undone.
          </p>
          <button
            disabled
            className="text-xs px-3 py-1.5 rounded-lg border border-red-300 text-red-600
                       opacity-50 cursor-not-allowed"
            title="Not implemented"
          >
            Delete organization
          </button>
        </div>
      </Section>
    </div>
  );
}
