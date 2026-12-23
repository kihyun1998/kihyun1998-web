'use client';

import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { Lamp, LampCeiling } from 'lucide-react';
import { THEME_TOGGLE_SELECTOR } from '@/components/theme-toggle';
import { handFocus } from '@/lib/cabin-focus';
import { domeLightsAfterPress, type DomeLightsReport } from '@/lib/cabin-rules';
import { domeLights, switchDomeLights } from '@/lib/dome-lights';

const noneOnServer = () => null;

export function DomeLightsToggle() {
  const report = useSyncExternalStore(domeLights.subscribe, domeLights.get, noneOnServer);

  if (report === null) return null;
  return <DomeLightsButton report={report} />;
}

function DomeLightsButton({ report }: { report: DomeLightsReport }) {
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
      onClick={() => switchDomeLights(domeLightsAfterPress(report))}
      aria-label="Dome lights"
      aria-pressed={report}
      className={`transition-colors hover:text-foreground ${report === false ? 'text-muted-foreground' : 'text-foreground'}`}
    >
      {report === false ? <Lamp className="size-4" /> : <LampCeiling className="size-4" />}
    </button>
  );
}
