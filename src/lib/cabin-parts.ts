import type { CabinPart, PartsDown } from './cabin-rules';
import { createSwitch, createValueStore } from './client-store';

export const cabinParts = createValueStore<PartsDown | null>(null);

const partsSwitch = createSwitch<CabinPart>();

export const pressPartsThrough = partsSwitch.through;

export function pressPart(part: CabinPart) {
  partsSwitch.ask(part);
}
