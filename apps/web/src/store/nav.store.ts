import { create } from 'zustand';

interface NavState {
  orgId: string;
  orgSlug: string;
  workspaceId: string;
  workspaceSlug: string;
  setNav: (data: { orgId: string; orgSlug: string; workspaceId: string; workspaceSlug: string }) => void;
  clearWorkspace: () => void;
}

export const useNavStore = create<NavState>((set) => ({
  orgId: '',
  orgSlug: '',
  workspaceId: '',
  workspaceSlug: '',
  setNav: (data) => set(data),
  clearWorkspace: () => set({ workspaceId: '', workspaceSlug: '' }),
}));
