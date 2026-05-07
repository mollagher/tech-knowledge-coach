import { describe, expect, it } from 'vitest';
import {
  THEME_STORAGE_KEY,
  applyTheme,
  getStoredThemeMode,
  resolveTheme,
  setThemeMode
} from '../../public/theme-preferences.js';

function createMockWindow({ prefersDark = false, storedThemeMode = null, storageAvailable = true } = {}) {
  const storage = new Map();

  if (storedThemeMode) {
    storage.set(THEME_STORAGE_KEY, storedThemeMode);
  }

  return {
    localStorage: {
      getItem(key) {
        if (!storageAvailable) throw new Error('storage unavailable');
        return storage.get(key) ?? null;
      },
      setItem(key, value) {
        if (!storageAvailable) throw new Error('storage unavailable');
        storage.set(key, value);
      }
    },
    matchMedia() {
      return {
        matches: prefersDark,
        addEventListener() {},
        removeEventListener() {}
      };
    },
    dispatchedEvents: [],
    dispatchEvent(event) {
      this.dispatchedEvents.push(event);
    },
    CustomEvent: class MockCustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    }
  };
}

function createMockDocument() {
  return {
    documentElement: {
      dataset: {},
      style: {}
    }
  };
}

describe('theme preferences', () => {
  it('resolves system mode against the current color-scheme preference', () => {
    const darkWindow = createMockWindow({ prefersDark: true });
    const lightWindow = createMockWindow({ prefersDark: false });

    expect(resolveTheme(darkWindow, 'system')).toBe('dark');
    expect(resolveTheme(lightWindow, 'system')).toBe('light');
    expect(resolveTheme(lightWindow, 'high-contrast')).toBe('high-contrast');
  });

  it('restores stored theme mode and falls back safely when storage is unavailable', () => {
    const storedWindow = createMockWindow({ storedThemeMode: 'dark' });
    const unavailableWindow = createMockWindow({ storageAvailable: false });

    expect(getStoredThemeMode(storedWindow)).toBe('dark');
    expect(getStoredThemeMode(unavailableWindow)).toBe('system');
  });

  it('persists and applies the selected theme mode to the document root', () => {
    const mockWindow = createMockWindow();
    const mockDocument = createMockDocument();

    const applied = setThemeMode(mockWindow, mockDocument, 'high-contrast');

    expect(applied).toEqual({
      mode: 'high-contrast',
      theme: 'high-contrast'
    });
    expect(getStoredThemeMode(mockWindow)).toBe('high-contrast');
    expect(mockDocument.documentElement.dataset.themeMode).toBe('high-contrast');
    expect(mockDocument.documentElement.dataset.theme).toBe('high-contrast');
    expect(mockDocument.documentElement.style.colorScheme).toBe('dark');
  });

  it('applies a resolved dark theme when system mode is active', () => {
    const mockWindow = createMockWindow({ prefersDark: true });
    const mockDocument = createMockDocument();

    const applied = applyTheme(mockWindow, mockDocument, 'system');

    expect(applied).toEqual({
      mode: 'system',
      theme: 'dark'
    });
    expect(mockDocument.documentElement.dataset.theme).toBe('dark');
  });
});
