// PROTOTYPE (#57): the ambient light colour the visitor picks, and the Cabin
// Screen's settings page it is picked on, shared by the scene and the header
// popover. Throwaway: lives on prototype/57-ambient-colour.
import { createValueStore } from './client-store';

export const AMBIENT_CHOICES = [
  { name: 'Purple', hex: '#8c3cff' },
  { name: 'Blue', hex: '#3c6bff' },
  { name: 'Cyan', hex: '#20c8ff' },
  { name: 'Green', hex: '#2fe07a' },
  { name: 'Amber', hex: '#ffa424' },
  { name: 'Red', hex: '#ff3b4e' },
  { name: 'Pink', hex: '#ff4fc3' },
];

export type SettingsWay = 'gear' | 'tab' | 'bar';

export const ambientChoice = createValueStore<string>(AMBIENT_CHOICES[0].hex);
export const settingsWay = createValueStore<SettingsWay | null>(null);
export const settingsOpen = createValueStore<boolean>(false);
