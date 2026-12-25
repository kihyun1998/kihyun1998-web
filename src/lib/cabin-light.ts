import type { CabinLight, DomeLightsOn } from './cabin-rules';
import { createSwitch, createValueStore } from './client-store';

export const cabinLight = createValueStore<CabinLight | null>(null);

const domeLightsSwitch = createSwitch<DomeLightsOn>();

export const switchDomeLightsThrough = domeLightsSwitch.through;

export function switchDomeLights(on: DomeLightsOn) {
  domeLightsSwitch.ask(on);
}
