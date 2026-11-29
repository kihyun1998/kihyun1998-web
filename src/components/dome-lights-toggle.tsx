'use client';

import { useSyncExternalStore } from 'react';
import { Lamp, LampCeiling } from 'lucide-react';
import { domeLights } from '@/lib/dome-lights';

const noneOnServer = () => null;

export function DomeLightsToggle() {
  const lights = useSyncExternalStore(domeLights.subscribe, domeLights.get, noneOnServer);

  if (lights === null) return null;
  const { on, ask } = lights;

  return (
    <button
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
