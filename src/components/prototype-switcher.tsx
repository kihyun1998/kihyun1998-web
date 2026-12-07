'use client';

// PROTOTYPE (#24): a floating variant switcher for UI prototypes. Never ships:
// it renders nothing in a production build.

import { useEffect } from 'react';

export type PrototypeVariant = { key: string; name: string };

export function PrototypeSwitcher({
  variants,
  current,
  onChange,
}: {
  variants: PrototypeVariant[];
  current: string;
  onChange: (key: string) => void;
}) {
  const index = Math.max(
    0,
    variants.findIndex((variant) => variant.key === current),
  );
  const step = (by: number) => onChange(variants[(index + by + variants.length) % variants.length].key);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, [contenteditable]')) return;
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  if (process.env.NODE_ENV === 'production') return null;
  const variant = variants[index];
  return (
    <div className="fixed top-32 left-1/2 whitespace-nowrap sm:top-16 z-[60] flex -translate-x-1/2 items-center gap-3 rounded-full border-2 border-fuchsia-500 bg-white px-3 py-1.5 font-mono text-xs text-black shadow-lg">
      <button type="button" onClick={() => step(-1)} aria-label="Previous variant">
        ←
      </button>
      <span>
        {variant.key} ({variant.name})
      </span>
      <button type="button" onClick={() => step(1)} aria-label="Next variant">
        →
      </button>
    </div>
  );
}
