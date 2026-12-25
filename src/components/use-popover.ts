'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { THEME_TOGGLE_SELECTOR } from '@/components/theme-toggle';
import { handFocus } from '@/lib/cabin-focus';

export function usePopover() {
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

  return { open, box, button, id, press, closeOnEscape, closeOnLeave };
}
