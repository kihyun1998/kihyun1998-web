import { AMBIENT_KEY, ambientFor, type AmbientColour } from './cabin-rules';
import { createValueStore } from './client-store';
import { readStored, writeStored } from './stored';

export const ambientColour = createValueStore<AmbientColour>(ambientFor(null));

let loaded = false;

export function loadAmbientColour() {
  if (loaded) return;
  loaded = true;
  ambientColour.set(ambientFor(readStored(AMBIENT_KEY)));
}

export function pickAmbientColour(colour: AmbientColour) {
  loaded = true;
  ambientColour.set(colour);
  writeStored(AMBIENT_KEY, colour.id);
}
