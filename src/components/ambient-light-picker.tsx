'use client';

import { useEffect, useRef, useSyncExternalStore, type KeyboardEvent } from 'react';
import { Palette } from 'lucide-react';
import { HeaderPopover } from '@/components/header-popover';
import { ambientColour, pickAmbientColour } from '@/lib/ambient-light';
import { cabinLight } from '@/lib/cabin-light';
import { AMBIENT_COLOURS, type AmbientColour } from '@/lib/cabin-rules';

const pickableNow = () => cabinLight.get()?.lighting === 'night';

const notOnServer = () => false;

const NEXT_KEYS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export function AmbientLightPicker() {
  const pickable = useSyncExternalStore(cabinLight.subscribe, pickableNow, notOnServer);

  if (!pickable) return null;
  return <Picker />;
}

function Picker() {
  const current = useSyncExternalStore(ambientColour.subscribe, ambientColour.get, ambientColour.get);

  return (
    <HeaderPopover
      label={`Ambient light colour: ${current.name}`}
      icon={
        <>
          <Palette className="size-4" aria-hidden />
          <span className="size-1.5 rounded-full" style={{ background: current.hex }} aria-hidden />
        </>
      }
      panelClass="gap-2.5 p-3"
    >
      <span className="text-[11px] font-semibold tracking-wide text-white/70 uppercase" aria-hidden>
        Ambient light
      </span>
      <Colours current={current} />
      <span className="text-[13px] font-semibold" aria-hidden>
        {current.name}
      </span>
    </HeaderPopover>
  );
}

function Colours({ current }: { current: AmbientColour }) {
  const radios = useRef(new Map<AmbientColour['id'], HTMLButtonElement>());

  useEffect(() => {
    radios.current.get(ambientColour.get().id)?.focus();
  }, []);

  const pickNext = (event: KeyboardEvent) => {
    const step = NEXT_KEYS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const at = AMBIENT_COLOURS.findIndex(({ id }) => id === current.id);
    const next = AMBIENT_COLOURS[(at + step + AMBIENT_COLOURS.length) % AMBIENT_COLOURS.length];
    pickAmbientColour(next);
    radios.current.get(next.id)?.focus();
  };

  return (
    <span role="radiogroup" aria-label="Ambient light colour" className="flex gap-2" onKeyDown={pickNext}>
      {AMBIENT_COLOURS.map((colour) => {
        const checked = colour.id === current.id;
        return (
          <button
            key={colour.id}
            ref={(node) => {
              if (node) radios.current.set(colour.id, node);
              else radios.current.delete(colour.id);
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={colour.name}
            title={colour.name}
            tabIndex={checked ? 0 : -1}
            onClick={() => pickAmbientColour(colour)}
            style={{ background: colour.hex }}
            className={`size-6 rounded-full transition-transform hover:scale-110 ${checked ? 'ring-2 ring-white ring-offset-2 ring-offset-black' : ''}`}
          />
        );
      })}
    </span>
  );
}
