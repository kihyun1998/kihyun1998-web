'use client';

import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { Lamp, LampCeiling } from 'lucide-react';
import { THEME_TOGGLE_SELECTOR } from '@/components/theme-toggle';
import { handFocus } from '@/lib/cabin-focus';
import { domeLights, switchDomeLights } from '@/lib/dome-lights';

const noneOnServer = () => null;

export function DomeLightsToggle() {
  const on = useSyncExternalStore(domeLights.subscribe, domeLights.get, noneOnServer);

  if (on === null) return null;
  return <DomeLightsButton on={on} />;
}

function DomeLightsButton({ on }: { on: boolean }) {
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const node = button.current!;
    return () =>
      handFocus(node, document.activeElement, document.querySelector<HTMLElement>(THEME_TOGGLE_SELECTOR));
  }, []);

  return (
    <button
      ref={button}
      type="button"
      onClick={() => switchDomeLights(!on)}
      aria-label="Dome lights"
      aria-pressed={on}
      className={`transition-colors hover:text-foreground ${on ? 'text-foreground' : 'text-muted-foreground'}`}
    >
      {on ? <LampCeiling className="size-4" /> : <Lamp className="size-4" />}
    </button>
  );
}
