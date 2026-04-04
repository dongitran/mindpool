import { create } from 'zustand';
import type { AuthUser, AuthConfig } from '@mindpool/shared';
import { api } from '../lib/api';

export type AuthStatus = 'booting' | 'anonymous' | 'authenticated';

interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  config: AuthConfig | null;
  isAuthPromptOpen: boolean;

  bootstrapSession: () => Promise<void>;
  setUser: (user: AuthUser) => void;
  setAnonymous: () => void;
  openAuthPrompt: () => void;
  closeAuthPrompt: () => void;
  handleUnauthorized: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'booting',
  user: null,
  config: null,
  isAuthPromptOpen: false,

  bootstrapSession: async () => {
    try {
      const [configRes, sessionRes] = await Promise.all([
        api.getAuthConfig(),
        api.getAuthSession(),
      ]);
      set({ config: configRes });
      if (sessionRes.status === 'authenticated' && sessionRes.user) {
        set({ status: 'authenticated', user: sessionRes.user });
      } else {
        set({ status: 'anonymous', user: null });
      }
    } catch {
      set({ status: 'anonymous', user: null });
    }
  },

  setUser: (user) => set({ status: 'authenticated', user, isAuthPromptOpen: false }),
  setAnonymous: () => set({ status: 'anonymous', user: null }),

  openAuthPrompt: () => set({ isAuthPromptOpen: true }),
  closeAuthPrompt: () => set({ isAuthPromptOpen: false }),

  handleUnauthorized: () => {
    import('../main').then(({ queryClient }) => queryClient.clear()).catch(() => {});
    set({ status: 'anonymous', user: null, isAuthPromptOpen: false });
    if (window.location.pathname.startsWith('/app')) {
      window.history.pushState(null, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  },
}));
