import { createClientStore, createSwitch } from './client-store';
import { writeStored } from './stored';

const STORAGE_KEY = 'theme';

export const themeStore = createClientStore();

export const isDarkNow = () => document.documentElement.classList.contains('dark');

export function setDark(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark);
  writeStored(STORAGE_KEY, dark ? 'dark' : 'light');
  themeStore.notify();
}

const themeSwitch = createSwitch<boolean>();

export const switchThemeThrough = themeSwitch.through;

export function switchTheme(dark: boolean) {
  if (!themeSwitch.ask(dark)) setDark(dark);
}
