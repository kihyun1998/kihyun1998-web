'use client';

// PROTOTYPE (#57): three ways into a settings page on the Cabin Screen, where
// the ambient light colour is picked, switched with ?variant=A|B|C on the home
// page. Every variant keeps the header icon's popover as the path for keyboard
// and screen readers. Throwaway: lives on the prototype/57-ambient-colour
// branch only. Not stored: every load starts purple. Shown only at night with
// the Cabin ready, as the brief says.

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Palette } from 'lucide-react';
import { AMBIENT_CHOICES, ambientChoice, settingsOpen, settingsWay, type SettingsWay } from '@/lib/ambient-prototype';
import { PrototypeSwitcher, type PrototypeVariant } from '@/components/prototype-switcher';

const VARIANTS: PrototypeVariant[] = [
  { key: 'A', name: 'gear on the Screen' },
  { key: 'B', name: 'Settings tab' },
  { key: 'C', name: 'bottom bar panel' },
];

const WAYS: Record<string, SettingsWay> = { A: 'gear', B: 'tab', C: 'bar' };

const nameOf = (hex: string) => AMBIENT_CHOICES.find((choice) => choice.hex === hex)?.name ?? hex;

export function AmbientPrototype({ ready, night }: { ready: boolean; night: boolean }) {
  const [variant, setVariant] = useState(
    () => (typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('variant')) ?? 'A',
  );
  const choose = (key: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('variant', key);
    window.history.replaceState(window.history.state, '', url);
    setVariant(key);
  };
  const shown = ready && night;

  useEffect(() => {
    settingsWay.set(WAYS[variant] ?? 'gear');
    settingsOpen.set(false);
    return () => settingsWay.set(null);
  }, [variant]);

  return (
    <>
      {shown && <HeaderPopover />}
      <PrototypeSwitcher variants={VARIANTS} current={variant} onChange={choose} />
    </>
  );
}

function useChoice() {
  return useSyncExternalStore(ambientChoice.subscribe, ambientChoice.get, ambientChoice.get);
}

function Swatches({ size }: { size: string }) {
  const current = useChoice();
  return (
    <div role="radiogroup" aria-label="Ambient light colour" className="flex gap-2">
      {AMBIENT_CHOICES.map(({ name, hex }) => {
        const on = hex === current;
        return (
          <button
            key={hex}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={name}
            title={name}
            onClick={() => ambientChoice.set(hex)}
            style={{ background: hex }}
            className={`${size} rounded-full transition-transform hover:scale-110 ${
              on ? 'ring-2 ring-white ring-offset-2 ring-offset-black/60' : ''
            }`}
          />
        );
      })}
    </div>
  );
}

function HeaderPopover() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const current = useChoice();
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frame = 0;
    let made: HTMLSpanElement | null = null;
    const find = () => {
      const dome = document.querySelector('button[aria-label="Dome lights"]');
      if (!dome) {
        frame = requestAnimationFrame(find);
        return;
      }
      made = document.createElement('span');
      made.className = 'relative inline-flex';
      dome.after(made);
      setSlot(made);
    };
    find();
    return () => {
      cancelAnimationFrame(frame);
      made?.remove();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !box.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  if (!slot) return null;
  return createPortal(
    <span ref={box} className="relative inline-flex">
      <button
        type="button"
        aria-label={`Ambient light colour: ${nameOf(current)}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
      >
        <Palette className="size-4" />
        <span className="size-2 rounded-full" style={{ background: current }} />
      </button>
      {open && (
        <span className="absolute top-8 right-0 z-50 flex flex-col gap-2 rounded-xl bg-black/70 p-3 text-white shadow-lg backdrop-blur">
          <span className="text-[11px] font-semibold tracking-wide text-white/70 uppercase">Ambient light</span>
          <Swatches size="size-6" />
          <span className="text-[13px] font-semibold">{nameOf(current)}</span>
        </span>
      )}
    </span>,
    slot,
  );
}
