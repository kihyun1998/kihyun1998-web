'use client';

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Lamp, LampCeiling } from 'lucide-react';
import { THEME_TOGGLE_SELECTOR } from '@/components/theme-toggle';
import { focusHandoff } from '@/lib/cabin-focus';
import { domeLights, type DomeLights } from '@/lib/dome-lights';

const noneOnServer = () => null;

export function DomeLightsToggle() {
  const lights = useSyncExternalStore(domeLights.subscribe, domeLights.get, noneOnServer);

  if (lights === null) return null;
  return <DomeLightsButton {...lights} />;
}

function DomeLightsButton({ on, ask }: DomeLights) {
  const button = useRef<HTMLButtonElement>(null);
  const [handoff] = useState(focusHandoff);
  useLayoutEffect(() => {
    const node = button.current;
    return () => {
      if (!node) return;
      handoff.leave(node, document.activeElement);
      const themeToggle = document.querySelector<HTMLElement>(THEME_TOGGLE_SELECTOR);
      if (themeToggle) handoff.arrive(themeToggle);
    };
  }, [handoff]);

  return (
    <button
      ref={button}
      type="button"
      onClick={() => ask(!on)}
      aria-label="Dome lights"
      aria-pressed={on}
      className={`transition-colors hover:text-foreground ${on ? 'text-foreground' : 'text-muted-foreground'}`}
    >
      {on ? <LampCeiling className="size-4" /> : <Lamp className="size-4" />}
    </button>
  );
}
