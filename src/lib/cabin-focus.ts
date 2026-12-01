export type Focusable = {
  closest(selectors: string): unknown;
  focus(): void;
};

export type Holder = { contains(other: never): boolean };

export function focusKeeper<E extends Focusable>() {
  let lost: E | null = null;
  return {
    cover(active: E | null, covered: readonly Holder[]) {
      if (active && covered.some((holder) => holder.contains(active as never))) lost = active;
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

export function focusHandoff() {
  let held = false;
  return {
    leave(holder: Holder, active: unknown) {
      if (holder.contains(active as never)) held = true;
    },
    arrive(control: Focusable) {
      if (!held) return;
      held = false;
      control.focus();
    },
  };
}
