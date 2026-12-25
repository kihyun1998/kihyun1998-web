'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { THEME_TOGGLE_SELECTOR } from '@/components/theme-toggle';
import { handFocus } from '@/lib/cabin-focus';

export function HeaderPopover({
  label,
  icon,
  panelClass,
  children,
}: {
  label: string;
  icon: ReactNode;
  panelClass: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    const node = box.current!;
    return () =>
      handFocus(node, document.activeElement, document.querySelector<HTMLElement>(THEME_TOGGLE_SELECTOR));
  }, []);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !open) return;
    event.stopPropagation();
    setOpen(false);
    button.current?.focus();
  };

  const closeOnLeave = (event: FocusEvent) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  };

  const press = () => {
    button.current?.focus();
    setOpen(!open);
  };

  return (
    <span ref={box} className="inline-flex" onKeyDown={closeOnEscape} onBlur={closeOnLeave}>
      <button
        ref={button}
        type="button"
        onClick={press}
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        className={`inline-flex items-center gap-1 transition-colors hover:text-foreground ${open ? 'text-foreground' : 'text-muted-foreground'}`}
      >
        {icon}
      </button>
      {open && (
        <span
          id={id}
          tabIndex={-1}
          className={`absolute top-full right-7 z-50 -mt-7 flex flex-col rounded-xl bg-black/75 text-white shadow-lg outline-none backdrop-blur ${panelClass}`}
        >
          {children}
        </span>
      )}
    </span>
  );
}
