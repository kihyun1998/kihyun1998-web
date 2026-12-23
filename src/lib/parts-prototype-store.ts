// PROTOTYPE (#39, #41): in memory only. Throwaway.
import { createValueStore } from './client-store';

export const CABIN_PARTS = ['windowLeft', 'windowRight', 'visorLeft', 'visorRight'] as const;
export type CabinPart = (typeof CABIN_PARTS)[number];
export type PartKind = 'window' | 'visor';
export type PartsOpen = Record<CabinPart, boolean>;

export const PART_NAMES: Record<CabinPart, string> = {
  windowLeft: 'Left window',
  windowRight: 'Right window',
  visorLeft: 'Left sun visor',
  visorRight: 'Right sun visor',
};

const shut: PartsOpen = { windowLeft: false, windowRight: false, visorLeft: false, visorRight: false };
export const partsStore = createValueStore<PartsOpen>(shut);
export const resetParts = () => partsStore.set(shut);

export const togglePart = (part: CabinPart) => {
  const open = partsStore.get();
  partsStore.set({ ...open, [part]: !open[part] });
};
export const pairReport = (open: PartsOpen, kind: PartKind) => {
  const [left, right] = [open[`${kind}Left`], open[`${kind}Right`]];
  return left === right ? left : ('mixed' as const);
};
export const togglePair = (kind: PartKind) => {
  const open = partsStore.get();
  const next = pairReport(open, kind) !== true;
  partsStore.set({ ...open, [`${kind}Left`]: next, [`${kind}Right`]: next });
};

// Glass travel in metres, visor flip in degrees.
export const stopsStore = createValueStore({ window: 0.2, visor: 75 });

export const VARIANTS = [
  { key: 'A', name: 'Two header toggles' },
  { key: 'B', name: 'One header popover' },
  { key: 'C', name: 'Buttons on keyboard focus' },
] as const;
export type VariantKey = (typeof VARIANTS)[number]['key'];
const fromUrl = (): VariantKey => {
  if (typeof window === 'undefined') return 'A';
  const asked = new URLSearchParams(window.location.search).get('variant');
  return VARIANTS.find(({ key }) => key === asked)?.key ?? 'A';
};
export const variantStore = createValueStore<VariantKey>(fromUrl());
export const showVariant = (key: VariantKey) => {
  const url = new URL(window.location.href);
  url.searchParams.set('variant', key);
  window.history.replaceState(window.history.state, '', url);
  variantStore.set(key);
};
