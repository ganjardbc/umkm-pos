import { ref, nextTick } from 'vue';

export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'theme';
const VALID_MODES: ThemeMode[] = ['light', 'dark', 'system'];

// Shared reactive state for dark mode across components
const sharedThemeMode = ref<ThemeMode>('system');
const sharedIsDark = ref(false);
let isInitialized = false;
let mediaQuery: MediaQueryList | null = null;

const getMediaQuery = (): MediaQueryList | null => {
  if (typeof window === 'undefined' || !window.matchMedia) return null;
  if (!mediaQuery) {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  }
  return mediaQuery;
};

const resolveIsDark = (mode: ThemeMode): boolean => {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return getMediaQuery()?.matches ?? false;
};

const applyDomTheme = (dark: boolean) => {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', dark);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', dark ? '#18181b' : '#ffffff');
  }
};

export const useDarkMode = () => {
  const applyMode = (mode: ThemeMode) => {
    const dark = resolveIsDark(mode);
    sharedIsDark.value = dark;
    applyDomTheme(dark);
  };

  const setThemeMode = (mode: ThemeMode) => {
    sharedThemeMode.value = mode;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, mode);
    }
    applyMode(mode);
  };

  const toggleDarkMode = () => {
    setThemeMode(sharedIsDark.value ? 'light' : 'dark');
  };

  const updateTheme = async () => {
    await nextTick();
    applyMode(sharedThemeMode.value);
  };

  const initializeTheme = async () => {
    if (isInitialized) return;
    isInitialized = true;

    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    const initialMode: ThemeMode = VALID_MODES.includes(saved as ThemeMode)
      ? (saved as ThemeMode)
      : 'system';

    sharedThemeMode.value = initialMode;
    applyMode(initialMode);

    const mq = getMediaQuery();
    if (mq) {
      const handleSystemChange = () => {
        if (sharedThemeMode.value === 'system') {
          applyMode('system');
        }
      };
      mq.addEventListener('change', handleSystemChange);
    }
  };

  return {
    isDark: sharedIsDark,
    themeMode: sharedThemeMode,
    setThemeMode,
    toggleDarkMode,
    updateTheme,
    initializeTheme,
  };
};
