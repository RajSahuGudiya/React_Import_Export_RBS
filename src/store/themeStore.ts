import { create } from 'zustand';

type Theme = 'light' | 'dark';
const STORAGE_KEY = 'app-theme-preference';

interface ThemeState {
  theme: Theme;
  toggle: () => void;
}

const readSaved = (): Theme => {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
};

/** Colours live in CSS (styles/themes); switching only toggles the class on <html>. */
const apply = (theme: Theme) => {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.classList.toggle('light', theme === 'light');
};

export const useThemeStore = create<ThemeState>()((set, get) => ({
  theme: 'dark',
  toggle: () => {
    const theme = get().theme === 'light' ? 'dark' : 'light';
    set({ theme });
    apply(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Storage blocked: the theme still applies for this visit
    }
  },
}));

/** Applies the saved theme (dark on a first visit). Called before the first render, so there is no flash. */
export function initTheme(): void {
  const theme = readSaved();
  useThemeStore.setState({ theme });
  apply(theme);
}
