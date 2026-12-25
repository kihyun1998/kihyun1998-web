'use client';

import { useSyncExternalStore } from 'react';
import { Settings2 } from 'lucide-react';
import { HeaderPopover } from '@/components/header-popover';
import { cabinParts, pressPart } from '@/lib/cabin-parts';
import { CABIN_PARTS, type CabinPart } from '@/lib/cabin-rules';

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
  return (
    <HeaderPopover
      label="Windows and sun visors"
      icon={<Settings2 className="size-4" aria-hidden />}
      panelClass="w-56 gap-1 p-2"
    >
      {CABIN_PARTS.map((part) => (
        <PartSwitch key={part} part={part} down={down[part]} />
      ))}
    </HeaderPopover>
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
