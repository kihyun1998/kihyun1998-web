import type { DomeLightsOn, DomeLightsReport } from './cabin-rules';
import { createSwitch, createValueStore } from './client-store';

export const domeLights = createValueStore<DomeLightsReport | null>(null);

const domeLightsSwitch = createSwitch<DomeLightsOn>();

export const switchDomeLightsThrough = domeLightsSwitch.through;

export function switchDomeLights(on: DomeLightsOn) {
  domeLightsSwitch.ask(on);
}
