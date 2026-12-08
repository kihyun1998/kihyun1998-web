import type { SettingsWay } from './ambient-prototype';
import type { Lighting } from './cabin-rules';
import { HOME_LIMIT, HOME_SECTIONS, homeLinks, sectionTitle, type HomeSectionId } from './home';
import { identityStatement, type Language } from './i18n';
import { openSourceLede, openSourceRows, type OpenSourceRow } from './open-source';
import { projects, projectsLede, type Project } from './projects';

export const SCREEN_WIDTH = 1600;
export const SCREEN_HEIGHT = 1200;

export type ScreenItem = { name: string; meta?: string; description?: string; href: string };

export type ScreenContent = {
  title: string;
  lede?: string;
  statement?: string;
  items: ScreenItem[];
  seeAll?: string;
};

export type ScreenData = { openSource: OpenSourceRow[]; projects: Project[] };

const siteData: ScreenData = { openSource: openSourceRows, projects };

export function screenContent(
  tab: HomeSectionId,
  language: Language,
  data: ScreenData = siteData,
): ScreenContent {
  switch (tab) {
    case 'about':
      return { title: 'Ki Hyun Park', statement: identityStatement[language], items: [] };
    case 'open-source':
      return {
        title: sectionTitle(tab),
        lede: openSourceLede,
        items: data.openSource.slice(0, HOME_LIMIT).map((row) => ({
          name: row.name,
          meta: row.kind === 'family' ? `${row.memberCount} packages` : row.ecosystem,
          href: row.href,
        })),
        seeAll: '/open-source',
      };
    case 'projects':
      return {
        title: sectionTitle(tab),
        lede: projectsLede,
        items: data.projects.slice(0, HOME_LIMIT).map(({ name, href, description }) => ({
          name,
          href,
          ...(description ? { description } : {}),
        })),
        seeAll: '/projects',
      };
    case 'blog':
    case 'online':
      return { title: sectionTitle(tab), items: homeLinks[tab] };
  }
}

export type ScreenState = {
  tab: HomeSectionId;
  language: Language;
  lighting: Lighting;
  hover: string | null;
  settings?: { way: SettingsWay; open: boolean; colours: { name: string; hex: string; selected: boolean }[] } | null;
  time: string;
  speed: number;
};

export type Zone = { key: string; x0: number; y0: number; x1: number; y1: number } & (
  | { kind: 'tab'; tab: HomeSectionId }
  | { kind: 'item'; href: string }
  | { kind: 'colour'; hex: string }
  | { kind: 'settings' }
  | { kind: 'close' }
  | { kind: 'panel' }
);

export type RectOp = {
  type: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  color: string;
};

export type TextOp = {
  type: 'text';
  text: string;
  x: number;
  y: number;
  font: string;
  color: string;
  align: 'left' | 'right' | 'center';
};

export type ScreenOp = RectOp | TextOp;

export type Measure = (text: string, font: string) => number;

const PALETTES = {
  day: { back: '#f3f4f6', text: '#14161a', muted: '#6b717c', line: '#dfe2e7', hot: '#e3e6eb' },
  night: { back: '#0c0e12', text: '#eef0f4', muted: '#8a909b', line: '#232731', hot: '#1b1f28' },
};
const ACCENT = '#3e6ae1';
const ON_ACCENT = '#ffffff';

const PAD = 80;
const INNER = SCREEN_WIDTH - PAD * 2;
const COLUMN_GAP = 60;
const ROWS_PER_COLUMN = 3;
const ROW_HEIGHT = 130;
const FIRST_ROW = 570;

const STATUS_FONT = '500 40px';
const TAB_FONT = '600 42px';
const TITLE_FONT = '700 88px';
const LEDE_FONT = '400 38px';
const STATEMENT_FONT = '500 58px';
const NAME_FONT = '500 48px';
const META_FONT = '400 32px';
const DESCRIPTION_FONT = '400 30px';
const SEE_ALL_FONT = '500 40px';
const SEE_ALL = 'See all →';

function fit(text: string, font: string, width: number, measure: Measure) {
  if (measure(text, font) <= width) return text;
  let kept = text;
  while (kept.length > 1 && measure(`${kept}…`, font) > width) kept = kept.slice(0, -1);
  return `${kept}…`;
}

function wrap(text: string, font: string, width: number, measure: Measure) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (line && measure(longer, font) > width) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function layoutScreen(
  state: ScreenState,
  measure: Measure,
  content: ScreenContent = screenContent(state.tab, state.language),
): { ops: ScreenOp[]; zones: Zone[] } {
  const palette = PALETTES[state.lighting];
  const ops: ScreenOp[] = [];
  const zones: Zone[] = [];
  const rect = (x: number, y: number, width: number, height: number, radius: number, color: string) =>
    ops.push({ type: 'rect', x, y, width, height, radius, color });
  const text = (
    value: string,
    x: number,
    y: number,
    font: string,
    color: string,
    align: 'left' | 'right' | 'center' = 'left',
  ) => ops.push({ type: 'text', text: value, x, y, font, color, align });

  rect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT, 0, palette.back);

  text(state.time, PAD, 70, STATUS_FONT, palette.muted);
  text(`${Math.round(state.speed)} km/h`, SCREEN_WIDTH - PAD, 70, STATUS_FONT, palette.muted, 'right');

  // PROTOTYPE #57: the settings page and its three ways in, shown only at night.
  const settings = state.lighting === 'night' ? state.settings : null;
  const onSettings = !!settings?.open && settings.way !== 'bar';
  const swatches = (x0: number, top: number, size: number, gap: number) => {
    settings?.colours.forEach((colour, index) => {
      const x = x0 + index * (size + gap);
      const key = `colour:${colour.hex}`;
      const hot = state.hover === key;
      if (colour.selected || hot) {
        rect(x - 14, top - 14, size + 28, size + 28, (size + 28) / 2, colour.selected ? palette.text : palette.muted);
        rect(x - 7, top - 7, size + 14, size + 14, (size + 14) / 2, palette.back);
      }
      rect(x, top, size, size, size / 2, colour.hex);
      text(colour.name, x + size / 2, top + size + 56, META_FONT, colour.selected ? palette.text : palette.muted, 'center');
      zones.push({ kind: 'colour', hex: colour.hex, key, x0: x - 18, y0: top - 18, x1: x + size + 18, y1: top + size + 80 });
    });
  };
  const sliders = (x: number, y: number, color: string) => {
    for (const [row, knob] of [[-18, 40], [0, 14], [18, 30]]) {
      rect(x, y + row - 2, 56, 4, 2, color);
      rect(x + knob - 7, y + row - 7, 14, 14, 7, color);
    }
  };

  if (settings?.way === 'gear') {
    const speedWidth = measure(`${Math.round(state.speed)} km/h`, STATUS_FONT);
    const x = SCREEN_WIDTH - PAD - speedWidth - 130;
    const hot = state.hover === 'settings';
    if (settings.open || hot) rect(x - 22, 70 - 40, 100, 80, 40, settings.open ? ACCENT : palette.hot);
    sliders(x, 70, settings.open ? ON_ACCENT : palette.text);
    zones.push({ kind: 'settings', key: 'settings', x0: x - 30, y0: 20, x1: x + 86, y1: 120 });
  }

  let tabX = PAD;
  for (const { id, title } of HOME_SECTIONS) {
    const key = `tab:${id}`;
    const width = measure(title, TAB_FONT) + 64;
    const open = id === state.tab && !onSettings;
    if (open || state.hover === key) rect(tabX, 130, width, 92, 46, open ? ACCENT : palette.hot);
    text(title, tabX + 32, 176, TAB_FONT, open ? ON_ACCENT : palette.text);
    zones.push({ kind: 'tab', tab: id, key, x0: tabX, y0: 130, x1: tabX + width, y1: 222 });
    tabX += width + 14;
  }
  if (settings?.way === 'tab') {
    const width = measure('Settings', TAB_FONT) + 64;
    if (onSettings || state.hover === 'settings') rect(tabX, 130, width, 92, 46, onSettings ? ACCENT : palette.hot);
    text('Settings', tabX + 32, 176, TAB_FONT, onSettings ? ON_ACCENT : palette.text);
    zones.push({ kind: 'settings', key: 'settings', x0: tabX, y0: 130, x1: tabX + width, y1: 222 });
  }

  if (onSettings) {
    text('Settings', PAD, 340, TITLE_FONT, palette.text);
    text('Ambient light', PAD, 480, NAME_FONT, palette.text);
    text('The footwell, the door bars and the dash strip, at night.', PAD, 540, META_FONT, palette.muted);
    swatches(PAD + 14, 640, 120, 64);
    return { ops, zones };
  }

  text(content.title, PAD, 340, TITLE_FONT, palette.text);
  if (content.lede) text(content.lede, PAD, 432, LEDE_FONT, palette.muted);

  if (content.statement) {
    wrap(content.statement, STATEMENT_FONT, INNER, measure).forEach((line, index) =>
      text(line, PAD, 490 + index * 84, STATEMENT_FONT, palette.text),
    );
  }

  const columns = content.items.length > ROWS_PER_COLUMN ? 2 : 1;
  const columnWidth = (INNER - (columns - 1) * COLUMN_GAP) / columns;
  content.items.forEach((item, index) => {
    const x = PAD + Math.floor(index / ROWS_PER_COLUMN) * (columnWidth + COLUMN_GAP);
    const y = FIRST_ROW + (index % ROWS_PER_COLUMN) * ROW_HEIGHT;
    const key = `item:${item.href}`;
    const zone = { x0: x - 24, y0: y - 58, x1: x + columnWidth, y1: y + 58 };
    const hot = state.hover === key;
    if (hot) rect(zone.x0, zone.y0, zone.x1 - zone.x0, zone.y1 - zone.y0, 20, palette.hot);

    const right = x + columnWidth - 20;
    const room = right - x - (item.meta ? measure(item.meta, META_FONT) + 40 : 0);
    const nameY = item.description ? y - 20 : y;
    text(fit(item.name, NAME_FONT, room, measure), x, nameY, NAME_FONT, hot ? ACCENT : palette.text);
    if (item.description) {
      text(fit(item.description, DESCRIPTION_FONT, room, measure), x, y + 28, DESCRIPTION_FONT, palette.muted);
    }
    if (item.meta) text(item.meta, right, y, META_FONT, palette.muted, 'right');
    rect(x, y + 63, columnWidth - 10, 2, 0, palette.line);
    zones.push({ kind: 'item', href: item.href, key, ...zone });
  });

  if (content.seeAll) {
    const key = `item:${content.seeAll}`;
    const y = FIRST_ROW + ROWS_PER_COLUMN * ROW_HEIGHT + 30;
    const width = measure(SEE_ALL, SEE_ALL_FONT) + 48;
    const zone = { x0: PAD - 24, y0: y - 44, x1: PAD - 24 + width, y1: y + 44 };
    const hot = state.hover === key;
    if (hot) rect(zone.x0, zone.y0, width, 88, 20, palette.hot);
    text(SEE_ALL, PAD, y, SEE_ALL_FONT, hot ? ACCENT : palette.muted);
    zones.push({ kind: 'item', href: content.seeAll, key, ...zone });
  }

  if (settings?.way === 'bar') {
    rect(0, 1090, SCREEN_WIDTH, 2, 0, palette.line);
    const current = settings.colours.find((colour) => colour.selected);
    const hot = state.hover === 'settings';
    const width = 64 + measure('Ambient', META_FONT) + 40;
    if (settings.open || hot) rect(PAD - 24, 1105, width, 80, 40, settings.open ? ACCENT : palette.hot);
    rect(PAD, 1125, 40, 40, 20, current?.hex ?? palette.muted);
    text('Ambient', PAD + 60, 1145, META_FONT, settings.open ? ON_ACCENT : palette.text);
    zones.push({ kind: 'settings', key: 'settings', x0: PAD - 30, y0: 1095, x1: PAD - 24 + width + 6, y1: 1195 });

    if (settings.open) {
      zones.length = 0;
      rect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT, 0, 'rgba(0, 0, 0, 0.6)');
      const panel = { x: 180, y: 300, width: SCREEN_WIDTH - 360, height: 600 };
      rect(panel.x, panel.y, panel.width, panel.height, 40, palette.hot);
      text('Ambient light', panel.x + 70, panel.y + 90, NAME_FONT, palette.text);
      text('The footwell, the door bars and the dash strip.', panel.x + 70, panel.y + 150, META_FONT, palette.muted);
      const size = 110;
      const gap = 48;
      const rowWidth = settings.colours.length * size + (settings.colours.length - 1) * gap;
      swatches(panel.x + (panel.width - rowWidth) / 2, panel.y + 240, size, gap);
      const doneWidth = measure('Done', SEE_ALL_FONT) + 72;
      const doneX = panel.x + panel.width - 70 - doneWidth;
      const doneHot = state.hover === 'close';
      rect(doneX, panel.y + panel.height - 120, doneWidth, 80, 40, doneHot ? ACCENT : palette.line);
      text('Done', doneX + doneWidth / 2, panel.y + panel.height - 80, SEE_ALL_FONT, doneHot ? ON_ACCENT : palette.text, 'center');
      zones.push({ kind: 'close', key: 'close', x0: doneX, y0: panel.y + panel.height - 120, x1: doneX + doneWidth, y1: panel.y + panel.height - 40 });
      zones.push({ kind: 'panel', key: 'panel', x0: panel.x, y0: panel.y, x1: panel.x + panel.width, y1: panel.y + panel.height });
      zones.push({ kind: 'close', key: 'backdrop', x0: 0, y0: 0, x1: SCREEN_WIDTH, y1: SCREEN_HEIGHT });
    }
  }

  return { ops, zones };
}

export function zoneAt(zones: Zone[], x: number, y: number): Zone | null {
  return zones.find((zone) => x >= zone.x0 && x <= zone.x1 && y >= zone.y0 && y <= zone.y1) ?? null;
}

export function paintScreen(context: CanvasRenderingContext2D, ops: ScreenOp[], family: string) {
  context.textBaseline = 'middle';
  for (const op of ops) {
    context.fillStyle = op.color;
    if (op.type === 'text') {
      context.font = `${op.font} ${family}`;
      context.textAlign = op.align;
      context.fillText(op.text, op.x, op.y);
    } else if (op.radius > 0) {
      context.beginPath();
      context.roundRect(op.x, op.y, op.width, op.height, op.radius);
      context.fill();
    } else {
      context.fillRect(op.x, op.y, op.width, op.height);
    }
  }
}
