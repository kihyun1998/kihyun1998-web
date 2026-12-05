'use client';

import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import { isDarkNow, switchTheme, themeStore } from '@/lib/theme';

const unknownOnServer = () => null;

export const THEME_TOGGLE_SELECTOR = '[data-theme-toggle]';

export function ThemeToggle() {
  const isDark = useSyncExternalStore(
    themeStore.subscribe,
    isDarkNow,
    unknownOnServer,
  );

  if (isDark === null) {
    return <span className="inline-block size-4" aria-hidden />;
  }

  return (
    <button
      type="button"
      data-theme-toggle
      onClick={() => switchTheme(!isDarkNow())}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className="text-muted-foreground transition-colors hover:text-foreground"
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}
