'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { Palette } from 'lucide-react';
import { THEME_TOGGLE_SELECTOR } from '@/components/theme-toggle';
import { ambientColour, ambientPickable, pickAmbientColour } from '@/lib/ambient-light';
import { handFocus } from '@/lib/cabin-focus';
import { AMBIENT_COLOURS, type AmbientColour } from '@/lib/cabin-rules';

const notOnServer = () => false;

const NEXT_KEYS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export function AmbientLightPicker() {
  const pickable = useSyncExternalStore(ambientPickable.subscribe, ambientPickable.get, notOnServer);

  if (!pickable) return null;
  return <Picker />;
}

function Picker() {
  const current = useSyncExternalStore(ambientColour.subscribe, ambientColour.get, ambientColour.get);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const radios = useRef(new Map<AmbientColour['id'], HTMLButtonElement>());
  const popover = useId();

  useLayoutEffect(() => {
    const node = box.current!;
    return () =>
      handFocus(node, document.activeElement, document.querySelector<HTMLElement>(THEME_TOGGLE_SELECTOR));
  }, []);

  useEffect(() => {
    if (!open) return;
    radios.current.get(ambientColour.get().id)?.focus();
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const keyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      setOpen(false);
      button.current?.focus();
      return;
    }
    const step = NEXT_KEYS[event.key];
    if (!open || step === undefined || !(event.target instanceof HTMLElement) || event.target.getAttribute('role') !== 'radio') return;
    event.preventDefault();
    const at = AMBIENT_COLOURS.findIndex(({ id }) => id === current.id);
    const next = AMBIENT_COLOURS[(at + step + AMBIENT_COLOURS.length) % AMBIENT_COLOURS.length];
    pickAmbientColour(next);
    radios.current.get(next.id)?.focus();
  };

  return (
    <span
      ref={box}
      className="relative inline-flex"
      onKeyDown={keyDown}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={`Ambient light colour: ${current.name}`}
        aria-expanded={open}
        aria-controls={popover}
        className={`inline-flex items-center gap-1 transition-colors hover:text-foreground ${open ? 'text-foreground' : 'text-muted-foreground'}`}
      >
        <Palette className="size-4" aria-hidden />
        <span className="size-1.5 rounded-full" style={{ background: current.hex }} aria-hidden />
      </button>
      {open && (
        <span
          id={popover}
          className="absolute top-full right-0 z-50 mt-3 flex flex-col gap-2.5 rounded-xl bg-black/75 p-3 text-white shadow-lg backdrop-blur"
        >
          <span className="text-[11px] font-semibold tracking-wide text-white/70 uppercase" aria-hidden>
            Ambient light
          </span>
          <span role="radiogroup" aria-label="Ambient light colour" className="flex gap-2">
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
          <span className="text-[13px] font-semibold" aria-hidden>
            {current.name}
          </span>
        </span>
      )}
    </span>
  );
}
