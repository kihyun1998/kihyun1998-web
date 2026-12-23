'use client';

// PROTOTYPE (#39, #41): variants A, B and C, switched with ?variant= on the home page. Throwaway.
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { Settings2 } from 'lucide-react';
import { domeLights } from '@/lib/dome-lights';
import {
  CABIN_PARTS,
  PART_NAMES,
  VARIANTS,
  pairReport,
  partsStore,
  resetParts,
  showVariant,
  stopsStore,
  togglePair,
  togglePart,
  variantStore,
  type CabinPart,
  type PartKind,
} from '@/lib/parts-prototype-store';

const useParts = () => useSyncExternalStore(partsStore.subscribe, partsStore.get, partsStore.get);
const useVariant = () => useSyncExternalStore(variantStore.subscribe, variantStore.get, () => 'A' as const);
const stateWord = (part: CabinPart, open: boolean) => (open ? 'Down' : part.startsWith('window') ? 'Up' : 'Stowed');

function WindowIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
      <path d="M3 20V12L10 4h11v16z" />
      <path d={open ? 'M3 16h18' : 'M3 12h18'} />
      {!open && <path d="M10 12V4M14 12l4-8" strokeWidth="1.5" />}
    </svg>
  );
}

function VisorIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <path d="M2 5h20" />
      <rect x="5" y="5" width="14" height={open ? 12 : 4} rx="1.5" />
    </svg>
  );
}

export function PartsHeader() {
  const ready = useSyncExternalStore(domeLights.subscribe, domeLights.get, () => null) !== null;
  const variant = useVariant();
  if (!ready) return null;
  if (variant === 'A') return <VariantA />;
  if (variant === 'B') return <VariantB />;
  return null;
}

function VariantA() {
  const parts = useParts();
  const toggle = (kind: PartKind, label: string, Icon: typeof WindowIcon) => {
    const report = pairReport(parts, kind);
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-pressed={report}
        onClick={() => togglePair(kind)}
        className={`transition-colors hover:text-foreground ${report === false ? 'text-muted-foreground' : 'text-foreground'}`}
      >
        <Icon open={report !== false} />
      </button>
    );
  };
  return (
    <>
      {toggle('window', 'Windows down', WindowIcon)}
      {toggle('visor', 'Sun visors down', VisorIcon)}
    </>
  );
}

function VariantB() {
  const parts = useParts();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const popover = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  return (
    <span
      ref={box}
      className="relative inline-flex"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.stopPropagation();
        setOpen(false);
        button.current?.focus();
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-label="Windows and sun visors"
        title="Windows and sun visors"
        aria-expanded={open}
        aria-controls={popover}
        onClick={() => setOpen(!open)}
        className={`transition-colors hover:text-foreground ${open ? 'text-foreground' : 'text-muted-foreground'}`}
      >
        <Settings2 className="size-4" aria-hidden />
      </button>
      {open && (
        <span
          id={popover}
          className="absolute top-full right-0 z-50 mt-3 flex w-56 flex-col gap-1 rounded-xl bg-black/75 p-2 text-white shadow-lg backdrop-blur"
        >
          {CABIN_PARTS.map((part) => (
            <button
              key={part}
              type="button"
              role="switch"
              aria-checked={parts[part]}
              aria-label={`${PART_NAMES[part]} down`}
              onClick={() => togglePart(part)}
              className="flex items-center justify-between rounded-lg px-2 py-1.5 text-[13px] font-semibold hover:bg-white/10"
            >
              {PART_NAMES[part]}
              <span className="flex items-center gap-2 text-white/70">
                {stateWord(part, parts[part])}
                <span className={`flex h-4 w-7 rounded-full p-0.5 ${parts[part] ? 'justify-end bg-[#3e6ae1]' : 'bg-white/30'}`}>
                  <span className="size-3 rounded-full bg-white" />
                </span>
              </span>
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

function VariantC() {
  const parts = useParts();
  return (
    <div
      role="group"
      aria-label="Windows and sun visors"
      className="over-cabin pointer-events-none absolute bottom-16 left-1/2 z-20 flex w-max max-w-[92vw] -translate-x-1/2 flex-wrap justify-center gap-2 rounded-3xl bg-black/75 p-2 opacity-0 focus-within:pointer-events-auto focus-within:opacity-100"
    >
      {CABIN_PARTS.map((part) => (
        <button
          key={part}
          type="button"
          aria-pressed={parts[part]}
          aria-label={`${PART_NAMES[part]} down`}
          onClick={() => togglePart(part)}
          className={`rounded-full px-3.5 py-2 text-[13px] font-semibold ${parts[part] ? 'bg-white text-black' : 'text-white hover:bg-white/10'}`}
        >
          {PART_NAMES[part]}: {stateWord(part, parts[part])}
        </button>
      ))}
    </div>
  );
}

export function PartsStage({ ready }: { ready: boolean }) {
  const variant = useVariant();
  useEffect(() => resetParts, []);
  if (!ready) return null;
  return (
    <>
      {variant === 'C' && <VariantC />}
      {process.env.NODE_ENV !== 'production' && <Panel />}
    </>
  );
}

function Panel() {
  const variant = useVariant();
  const parts = useParts();
  const stops = useSyncExternalStore(stopsStore.subscribe, stopsStore.get, stopsStore.get);
  const index = VARIANTS.findIndex(({ key }) => key === variant);
  const step = (by: number) => showVariant(VARIANTS[(index + by + VARIANTS.length) % VARIANTS.length].key);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || (event.target as HTMLElement | null)?.closest('input, [role=radio]')) return;
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  return (
    <details
      open
      className="absolute bottom-28 left-4 z-30 w-60 rounded-xl border-2 border-fuchsia-500 bg-white px-3 py-2 font-mono text-[11px] text-black shadow-lg sm:bottom-16"
    >
      <summary className="cursor-pointer">Prototype #39 #41</summary>
      <div className="mt-2 flex items-center justify-between">
        <button type="button" onClick={() => step(-1)} aria-label="Previous variant">←</button>
        <span>{variant}: {VARIANTS[index].name}</span>
        <button type="button" onClick={() => step(1)} aria-label="Next variant">→</button>
      </div>
      <label className="mt-2 block">
        Glass down: {Math.round(stops.window * 100)} cm
        <input
          type="range" min={4} max={34} value={Math.round(stops.window * 100)} className="w-full"
          onChange={(event) => stopsStore.set({ ...stops, window: Number(event.target.value) / 100 })}
        />
      </label>
      <label className="block">
        Visor flip: {stops.visor}°
        <input
          type="range" min={30} max={110} value={stops.visor} className="w-full"
          onChange={(event) => stopsStore.set({ ...stops, visor: Number(event.target.value) })}
        />
      </label>
      <p>Window L {stateWord('windowLeft', parts.windowLeft)} / R {stateWord('windowRight', parts.windowRight)}</p>
      <p>Visor L {stateWord('visorLeft', parts.visorLeft)} / R {stateWord('visorRight', parts.visorRight)}</p>
    </details>
  );
}
