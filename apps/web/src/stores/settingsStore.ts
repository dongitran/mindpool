import { create } from 'zustand';

interface SettingsData {
  defaultModel: string;
  thinkingBudget: number;
  autoStartDiscussion: boolean;
  showThinkingDefault: boolean;
  mindxEnabled: boolean;
  autoRecap: boolean;
  maxAgentsPerPool: number;
  compactSidebar: boolean;
  accentColor: string;
  apiKeys: { kimi?: string; minimax?: string };
}

interface SettingsState extends SettingsData {
  updateSetting: <K extends keyof SettingsData>(key: K, value: SettingsData[K]) => void;
  setAll: (settings: Partial<SettingsData>) => void;
  syncFromServer: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  defaultModel: 'kimi-k2',
  thinkingBudget: 10,
  autoStartDiscussion: true,
  showThinkingDefault: false,
  mindxEnabled: true,
  autoRecap: true,
  maxAgentsPerPool: 6,
  compactSidebar: false,
  accentColor: '#3dffc0',
  apiKeys: {},

  updateSetting: (key, value) => set({ [key]: value } as Partial<SettingsState>),
  setAll: (settings) => set(settings),
  syncFromServer: async () => {
    try {
      const { api } = await import('../lib/api');
      const settings = await api.getSettings();
      set(settings as Partial<SettingsData>);
    } catch { /* fail silently */ }
  },
}));
