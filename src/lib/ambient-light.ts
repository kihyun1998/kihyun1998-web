import { AMBIENT_KEY, ambientFor, type AmbientColour } from './cabin-rules';
import { createValueStore } from './client-store';

export const ambientColour = createValueStore<AmbientColour>(ambientFor(null));

export const ambientPickable = createValueStore(false);

let loaded = false;

export function loadAmbientColour() {
  if (loaded) return;
  loaded = true;
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(AMBIENT_KEY);
  } catch {}
  ambientColour.set(ambientFor(stored));
}

export function pickAmbientColour(colour: AmbientColour) {
  loaded = true;
  ambientColour.set(colour);
  try {
    localStorage.setItem(AMBIENT_KEY, colour.id);
  } catch {}
}
