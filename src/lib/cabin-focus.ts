export type Focusable = {
  closest(selectors: string): unknown;
  focus(): void;
};

export type Holder = { contains(other: unknown): boolean };

export function focusKeeper() {
  let lost: Focusable | null = null;
  return {
    cover(active: Focusable | null, covered: readonly Holder[]) {
      if (active && covered.some((holder) => holder.contains(active))) lost = active;
    },
    moved(target: unknown) {
      if (target !== lost) lost = null;
    },
    giveBack(active: unknown, body: unknown) {
      if (!lost) return;
      if (active !== body && active !== null && active !== lost) {
        lost = null;
        return;
      }
      if (lost.closest('[inert]')) return;
      lost.focus();
      lost = null;
    },
  };
}

const heldFocus = (holder: Holder, active: unknown) => holder.contains(active);

export function handFocus(leaving: Holder, active: unknown, control: Pick<Focusable, 'focus'> | null) {
  if (control && heldFocus(leaving, active)) control.focus();
}

export function focusHandoff() {
  let held = false;
  return {
    leave(holder: Holder, active: unknown) {
      if (heldFocus(holder, active)) held = true;
    },
    arrive(control: Pick<Focusable, 'focus'>) {
      if (!held) return;
      held = false;
      control.focus();
    },
  };
}
