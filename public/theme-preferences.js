export const THEME_STORAGE_KEY = 'tech-knowledge-coach:view-mode';
export const THEME_CHANGE_EVENT = 'tech-knowledge-coach:themechange';
export const THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'high-contrast', label: 'High Contrast' }
];

export function normalizeThemeMode(mode) {
  return THEME_OPTIONS.some((option) => option.value === mode) ? mode : 'system';
}

export function getStoredThemeMode(win = globalThis.window) {
  if (!win?.localStorage) return 'system';

  try {
    return normalizeThemeMode(win.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'system';
  }
}

export function persistThemeMode(win = globalThis.window, mode) {
  if (!win?.localStorage) return;

  try {
    win.localStorage.setItem(THEME_STORAGE_KEY, normalizeThemeMode(mode));
  } catch {
    // Ignore storage issues so theming still works for this session.
  }
}

export function resolveTheme(win = globalThis.window, mode = 'system') {
  const normalizedMode = normalizeThemeMode(mode);

  if (normalizedMode === 'system') {
    return win?.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  return normalizedMode;
}

export function applyTheme(win = globalThis.window, doc = globalThis.document, mode = 'system') {
  if (!doc?.documentElement) {
    return {
      mode: normalizeThemeMode(mode),
      theme: resolveTheme(win, mode)
    };
  }

  const normalizedMode = normalizeThemeMode(mode);
  const theme = resolveTheme(win, normalizedMode);
  const root = doc.documentElement;

  root.dataset.themeMode = normalizedMode;
  root.dataset.theme = theme;
  root.style.colorScheme = theme === 'dark' || theme === 'high-contrast' ? 'dark' : 'light';

  return { mode: normalizedMode, theme };
}

function dispatchThemeChange(win, detail) {
  if (!win?.dispatchEvent || !win?.CustomEvent) return;

  win.dispatchEvent(
    new win.CustomEvent(THEME_CHANGE_EVENT, {
      detail
    })
  );
}

export function applyStoredTheme(win = globalThis.window, doc = globalThis.document) {
  const applied = applyTheme(win, doc, getStoredThemeMode(win));
  dispatchThemeChange(win, applied);
  return applied;
}

export function setThemeMode(win = globalThis.window, doc = globalThis.document, mode) {
  const normalizedMode = normalizeThemeMode(mode);
  persistThemeMode(win, normalizedMode);

  const applied = applyTheme(win, doc, normalizedMode);
  dispatchThemeChange(win, applied);
  return applied;
}

export function startThemeChangeListener(win = globalThis.window, doc = globalThis.document) {
  if (!win?.addEventListener) {
    return () => {};
  }

  const mediaQuery = win.matchMedia?.('(prefers-color-scheme: dark)') ?? null;

  const handleSystemThemeChange = () => {
    if (getStoredThemeMode(win) !== 'system') return;
    applyStoredTheme(win, doc);
  };

  const handleStorage = (event) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    applyStoredTheme(win, doc);
  };

  if (mediaQuery?.addEventListener) {
    mediaQuery.addEventListener('change', handleSystemThemeChange);
  } else if (mediaQuery?.addListener) {
    mediaQuery.addListener(handleSystemThemeChange);
  }

  win.addEventListener('storage', handleStorage);

  return () => {
    if (mediaQuery?.removeEventListener) {
      mediaQuery.removeEventListener('change', handleSystemThemeChange);
    } else if (mediaQuery?.removeListener) {
      mediaQuery.removeListener(handleSystemThemeChange);
    }

    win.removeEventListener('storage', handleStorage);
  };
}

const themeApi = {
  THEME_STORAGE_KEY,
  THEME_CHANGE_EVENT,
  THEME_OPTIONS,
  normalizeThemeMode,
  getStoredThemeMode,
  persistThemeMode,
  resolveTheme,
  applyTheme,
  applyStoredTheme,
  setThemeMode,
  startThemeChangeListener
};

globalThis.TechKnowledgeCoachTheme = themeApi;

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  applyStoredTheme(window, document);

  if (!window.__TECH_KNOWLEDGE_COACH_THEME_CLEANUP__) {
    window.__TECH_KNOWLEDGE_COACH_THEME_CLEANUP__ = startThemeChangeListener(window, document);
  }
}
