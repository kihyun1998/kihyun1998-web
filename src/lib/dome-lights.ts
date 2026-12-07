import { createSwitch, createValueStore } from './client-store';

export const domeLights = createValueStore<boolean | null>(null);

const domeLightsSwitch = createSwitch<boolean>();

export const switchDomeLightsThrough = domeLightsSwitch.through;

export function switchDomeLights(on: boolean) {
  domeLightsSwitch.ask(on);
}
