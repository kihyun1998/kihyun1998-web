import { AMBIENT_COLOURS, type AmbientColour, type Lighting } from './cabin-rules';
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
  settings: ScreenSettings;
  time: string;
  speed: number;
};

export type ScreenSettings = {
  open: boolean;
  current: AmbientColour['id'];
};

export type Zone = { key: string; x0: number; y0: number; x1: number; y1: number } & (
  | { kind: 'tab'; tab: HomeSectionId }
  | { kind: 'item'; href: string }
  | { kind: 'settings' }
  | { kind: 'colour'; colour: AmbientColour['id'] }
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

type Align = 'left' | 'right' | 'center';

export type TextOp = {
  type: 'text';
  text: string;
  x: number;
  y: number;
  font: string;
  color: string;
  align: Align;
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

const STATUS_Y = 70;
const TAB_TOP = 130;
const TAB_HEIGHT = 92;
const ICON_GAP = 40;
const ICON_WIDTH = 100;
const ICON_HEIGHT = 80;
const SLIDER_LENGTH = 56;
const SLIDER_SPACING = 18;
const SLIDER_KNOBS = [40, 14, 30];
const WIDEST_SPEEDS = [...'0123456789'].map((digit) => `${digit.repeat(3)} km/h`);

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
const CURRENT_FONT = '700 32px';

const SETTINGS_TITLE = 'Settings';
const AMBIENT_TITLE = 'Ambient light';
const AMBIENT_LINE = 'Lights the footwell, the door bars and the dash strip.';
const SWATCH_TOP = 640;
const SWATCH_SIZE = 120;
const SWATCH_GAP = 64;
const SWATCH_RING = 14;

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

type Pen = ReturnType<typeof screenPen>;

function screenPen(lighting: Lighting, measure: Measure) {
  const palette = PALETTES[lighting];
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
    align: Align = 'left',
  ) => ops.push({ type: 'text', text: value, x, y, font, color, align });
  const pill = (x: number, y: number, width: number, height: number, look: { on: boolean; hot: boolean }) => {
    if (look.on || look.hot) rect(x, y, width, height, height / 2, look.on ? ACCENT : palette.hot);
    return look.on ? ON_ACCENT : palette.text;
  };
  return { palette, ops, zones, rect, text, pill, measure };
}

export function layoutScreen(
  state: ScreenState,
  measure: Measure,
  content?: ScreenContent,
): { ops: ScreenOp[]; zones: Zone[] } {
  const pen = screenPen(state.lighting, measure);
  const night = state.lighting === 'night';
  const settingsOpen = night && state.settings.open;

  pen.rect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT, 0, pen.palette.back);
  layoutStatus(pen, state);
  if (night) layoutSettingsIcon(pen, state.hover, settingsOpen);
  layoutTabs(pen, state.hover, settingsOpen ? null : state.tab);
  if (settingsOpen) layoutSettings(pen, state.hover, state.settings.current);
  else layoutContent(pen, state.hover, content ?? screenContent(state.tab, state.language));

  return { ops: pen.ops, zones: pen.zones };
}

function layoutStatus({ palette, text }: Pen, { time, speed }: ScreenState) {
  text(time, PAD, STATUS_Y, STATUS_FONT, palette.muted);
  text(`${Math.round(speed)} km/h`, SCREEN_WIDTH - PAD, STATUS_Y, STATUS_FONT, palette.muted, 'right');
}

function layoutSettingsIcon({ zones, rect, pill, measure }: Pen, hover: string | null, open: boolean) {
  const key = 'settings';
  const speedRoom = Math.max(...WIDEST_SPEEDS.map((widest) => measure(widest, STATUS_FONT)));
  const x1 = SCREEN_WIDTH - PAD - speedRoom - ICON_GAP;
  const zone = { x0: x1 - ICON_WIDTH, y0: STATUS_Y - ICON_HEIGHT / 2, x1, y1: STATUS_Y + ICON_HEIGHT / 2 };
  const ink = pill(zone.x0, zone.y0, ICON_WIDTH, ICON_HEIGHT, { on: open, hot: hover === key });
  const left = zone.x0 + (ICON_WIDTH - SLIDER_LENGTH) / 2;
  SLIDER_KNOBS.forEach((knob, index) => {
    const y = STATUS_Y + (index - 1) * SLIDER_SPACING;
    rect(left, y - 2, SLIDER_LENGTH, 4, 2, ink);
    rect(left + knob - 7, y - 7, 14, 14, 7, ink);
  });
  zones.push({ kind: 'settings', key, ...zone });
}

function layoutTabs({ zones, text, pill, measure }: Pen, hover: string | null, shown: HomeSectionId | null) {
  let x = PAD;
  for (const { id, title } of HOME_SECTIONS) {
    const key = `tab:${id}`;
    const width = measure(title, TAB_FONT) + 64;
    const ink = pill(x, TAB_TOP, width, TAB_HEIGHT, { on: id === shown, hot: hover === key });
    text(title, x + 32, TAB_TOP + TAB_HEIGHT / 2, TAB_FONT, ink);
    zones.push({ kind: 'tab', tab: id, key, x0: x, y0: TAB_TOP, x1: x + width, y1: TAB_TOP + TAB_HEIGHT });
    x += width + 14;
  }
}

function layoutSettings({ palette, zones, rect, text }: Pen, hover: string | null, picked: AmbientColour['id']) {
  text(SETTINGS_TITLE, PAD, 340, TITLE_FONT, palette.text);
  text(AMBIENT_TITLE, PAD, 480, NAME_FONT, palette.text);
  text(AMBIENT_LINE, PAD, 540, META_FONT, palette.muted);
  AMBIENT_COLOURS.forEach(({ id, name, hex }, index) => {
    const key = `colour:${id}`;
    const x = PAD + SWATCH_RING + index * (SWATCH_SIZE + SWATCH_GAP);
    const current = id === picked;
    if (current || hover === key) {
      const outer = SWATCH_SIZE + SWATCH_RING * 2;
      const inner = SWATCH_SIZE + SWATCH_RING;
      rect(x - SWATCH_RING, SWATCH_TOP - SWATCH_RING, outer, outer, outer / 2, current ? palette.text : palette.muted);
      rect(x - SWATCH_RING / 2, SWATCH_TOP - SWATCH_RING / 2, inner, inner, inner / 2, palette.back);
    }
    rect(x, SWATCH_TOP, SWATCH_SIZE, SWATCH_SIZE, SWATCH_SIZE / 2, hex);
    const nameY = SWATCH_TOP + SWATCH_SIZE + 56;
    const centre = x + SWATCH_SIZE / 2;
    text(name, centre, nameY, current ? CURRENT_FONT : META_FONT, current ? palette.text : palette.muted, 'center');
    zones.push({
      kind: 'colour',
      colour: id,
      key,
      x0: x - SWATCH_RING - 4,
      y0: SWATCH_TOP - SWATCH_RING - 4,
      x1: x + SWATCH_SIZE + SWATCH_RING + 4,
      y1: nameY + 24,
    });
  });
}

function layoutContent({ palette, zones, rect, text, measure }: Pen, hover: string | null, content: ScreenContent) {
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
    const hot = hover === key;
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
    const hot = hover === key;
    if (hot) rect(zone.x0, zone.y0, width, 88, 20, palette.hot);
    text(SEE_ALL, PAD, y, SEE_ALL_FONT, hot ? ACCENT : palette.muted);
    zones.push({ kind: 'item', href: content.seeAll, key, ...zone });
  }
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
