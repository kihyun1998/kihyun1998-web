'use client';

import { useSyncExternalStore } from 'react';
import { Settings2 } from 'lucide-react';
import { usePopover } from '@/components/use-popover';
import { cabinParts, pressPart } from '@/lib/cabin-parts';
import { CABIN_PARTS, type CabinPart, type PartsDown } from '@/lib/cabin-rules';

const noneOnServer = () => null;

const LABELS: Record<CabinPart, { name: string; rest: string }> = {
  windowLeft: { name: 'Left window', rest: 'Up' },
  windowRight: { name: 'Right window', rest: 'Up' },
  visorLeft: { name: 'Left sun visor', rest: 'Stowed' },
  visorRight: { name: 'Right sun visor', rest: 'Stowed' },
};

export function CabinPartsPopover() {
  const down = useSyncExternalStore(cabinParts.subscribe, cabinParts.get, noneOnServer);

  if (down === null) return null;
  return <Popover down={down} />;
}

function Popover({ down }: { down: PartsDown }) {
  const { open, setOpen, box, button, id, closeOnEscape } = usePopover();

  return (
    <span
      ref={box}
      className="inline-flex"
      onKeyDown={closeOnEscape}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen(!open);
        }}
        aria-label="Windows and sun visors"
        aria-expanded={open}
        aria-controls={id}
        className={`transition-colors hover:text-foreground ${open ? 'text-foreground' : 'text-muted-foreground'}`}
      >
        <Settings2 className="size-4" aria-hidden />
      </button>
      {open && (
        <span
          id={id}
          tabIndex={-1}
          className="absolute top-full right-7 z-50 -mt-7 flex w-56 flex-col gap-1 rounded-xl bg-black/75 p-2 text-white shadow-lg outline-none backdrop-blur"
        >
          {CABIN_PARTS.map((part) => (
            <PartSwitch key={part} part={part} down={down[part]} />
          ))}
        </span>
      )}
    </span>
  );
}

function PartSwitch({ part, down }: { part: CabinPart; down: boolean }) {
  const { name, rest } = LABELS[part];
  return (
    <button
      type="button"
      role="switch"
      aria-checked={down}
      aria-label={`${name} down`}
      onClick={() => pressPart(part)}
      className="flex items-center justify-between rounded-lg px-2 py-1.5 text-[13px] font-semibold transition-colors hover:bg-white/10"
    >
      {name}
      <span className="flex items-center gap-2 text-white/70">
        {down ? 'Down' : rest}
        <span className={`flex h-4 w-7 rounded-full p-0.5 ${down ? 'justify-end bg-[#3e6ae1]' : 'bg-white/30'}`} aria-hidden>
          <span className="size-3 rounded-full bg-white" />
        </span>
      </span>
    </button>
  );
}
