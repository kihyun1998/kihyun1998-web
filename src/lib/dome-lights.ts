import { createValueStore } from './client-store';

export type DomeLights = { on: boolean; ask: (on: boolean) => void };

export const domeLights = createValueStore<DomeLights | null>(null);
