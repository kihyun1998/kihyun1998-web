import { describe, expect, it } from 'vitest';
import {
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  layoutScreen,
  screenContent,
  zoneAt,
  type ScreenContent,
  type ScreenState,
  type TextOp,
  type Zone,
} from './cabin-screen';
import { AMBIENT_COLOURS, type AmbientColour } from './cabin-rules';
import { HOME_LIMIT, HOME_SECTIONS, sectionFromHash, sectionHref } from './home';
import { identityStatement } from './i18n';
import { openSourceRows } from './open-source';
import { projects } from './projects';
import { BLOG_URL, GITHUB_URL } from './site';

const halfEmPerGlyph = (text: string, font: string) =>
  text.length * Number(/(\d+)px/.exec(font)![1]) * 0.5;

const state = (over: Partial<ScreenState> = {}): ScreenState => ({
  tab: 'about',
  language: 'en',
  lighting: 'day',
  hover: null,
  settings: { open: false, colours: AMBIENT_COLOURS, current: 'purple' },
  time: '09:41',
  speed: 50,
  ...over,
});

const texts = (ops: ReturnType<typeof layoutScreen>['ops']) =>
  ops.filter((op): op is TextOp => op.type === 'text');

describe('the home sections', () => {
  it('are About, Open Source, Projects, Blog and Online, in that order', () => {
    expect(HOME_SECTIONS.map((section) => section.title)).toEqual([
      'About',
      'Open Source',
      'Projects',
      'Blog',
      'Online',
    ]);
  });

  it('are found again from the hash their link carries', () => {
    for (const { id } of HOME_SECTIONS) {
      expect(sectionHref(id).startsWith('/#')).toBe(true);
      expect(sectionFromHash(sectionHref(id).slice(1))).toBe(id);
    }
  });

  it('carry the id the Reading Home gives the heading of that title', () => {
    expect(HOME_SECTIONS.filter(({ id }) => id !== 'about').map(({ id }) => id)).toEqual([
      'open-source',
      'projects',
      'blog',
      'online',
    ]);
    expect(
      (['open-source', 'projects', 'blog', 'online'] as const).map((id) => screenContent(id, 'en').title),
    ).toEqual(['Open Source', 'Projects', 'Blog', 'Online']);
  });

  it('are not found from an empty or unknown hash', () => {
    expect(sectionFromHash('')).toBeNull();
    expect(sectionFromHash('#')).toBeNull();
    expect(sectionFromHash('#nowhere')).toBeNull();
  });
});

describe('what the Cabin Screen shows', () => {
  it('shows the Identity Statement on the About tab, in the chosen language', () => {
    expect(screenContent('about', 'en').statement).toBe(identityStatement.en);
    expect(screenContent('about', 'ko').statement).toBe(identityStatement.ko);
    expect(screenContent('about', 'ko').items).toEqual([]);
  });

  it('shows the capped Open Source rows with their tags and a See all link', () => {
    const content = screenContent('open-source', 'en');
    const rows = openSourceRows.slice(0, HOME_LIMIT);
    expect(HOME_LIMIT).toBe(6);
    expect(content.items.map((item) => item.name)).toEqual(rows.map((row) => row.name));
    expect(content.items.map((item) => item.href)).toEqual(rows.map((row) => row.href));
    expect(content.seeAll).toBe('/open-source');
    expect(content.statement).toBeUndefined();
  });

  it('tags a Package with its Ecosystem and a Family with its member count', () => {
    const content = screenContent('open-source', 'en', {
      openSource: [
        {
          kind: 'package',
          name: 'flutter_bin',
          ecosystem: 'Flutter',
          href: 'https://pub.dev/packages/flutter_bin',
          repo: 'https://github.com/kihyun1998/flutter_bin',
        },
        {
          kind: 'family',
          slug: 'justerm',
          name: 'justerm',
          href: '/open-source/justerm',
          memberCount: 4,
          ecosystems: ['Rust', 'npm'],
        },
      ],
      projects: [],
    });
    expect(content.items).toEqual([
      { name: 'flutter_bin', meta: 'Flutter', href: 'https://pub.dev/packages/flutter_bin' },
      { name: 'justerm', meta: '4 packages', href: '/open-source/justerm' },
    ]);
  });

  it('caps the rows it is given', () => {
    const many = Array.from({ length: 9 }, (_, index) => ({
      name: `Project ${index}`,
      href: `https://example.com/${index}`,
    }));
    const content = screenContent('projects', 'en', { openSource: [], projects: many });
    expect(content.items.map((item) => item.name)).toEqual(
      many.slice(0, 6).map((project) => project.name),
    );
  });

  it('shows the Projects with their descriptions and a See all link', () => {
    const content = screenContent('projects', 'en', {
      openSource: [],
      projects: [
        { name: 'Just MLB', href: 'https://mlb.kihyun1998.com', description: 'Live scores' },
        { name: 'Pricly', href: 'https://pricly.vercel.app' },
      ],
    });
    expect(content.items).toEqual([
      { name: 'Just MLB', href: 'https://mlb.kihyun1998.com', description: 'Live scores' },
      { name: 'Pricly', href: 'https://pricly.vercel.app' },
    ]);
    expect(content.seeAll).toBe('/projects');
    expect(screenContent('projects', 'en').items.map((item) => item.name)).toEqual(
      projects.slice(0, HOME_LIMIT).map((project) => project.name),
    );
  });

  it('gives the one link to the Blog on the Blog tab', () => {
    const content = screenContent('blog', 'en');
    expect(content.items.map((item) => item.href)).toEqual([BLOG_URL]);
    expect(content.seeAll).toBeUndefined();
  });

  it('gives the GitHub profile and the Blog on the Online tab', () => {
    const content = screenContent('online', 'en');
    expect(content.items.map((item) => [item.name, item.href])).toEqual([
      ['GitHub', GITHUB_URL],
      ['Blog', BLOG_URL],
    ]);
  });
});

const inside = (zone: Zone) =>
  zone.x0 >= 0 && zone.y0 >= 0 && zone.x1 <= SCREEN_WIDTH && zone.y1 <= SCREEN_HEIGHT;
const overlap = (a: Zone, b: Zone) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const centre = (zone: Zone) => [(zone.x0 + zone.x1) / 2, (zone.y0 + zone.y1) / 2] as const;

describe('the Cabin Screen layout', () => {
  it('is a 4:3 drawing', () => {
    expect(SCREEN_WIDTH / SCREEN_HEIGHT).toBeCloseTo(4 / 3);
  });

  it('shows the time and the speed', () => {
    const drawn = texts(layoutScreen(state({ time: '18:05', speed: 47.6 }), halfEmPerGlyph).ops);
    expect(drawn.some((op) => op.text === '18:05')).toBe(true);
    expect(drawn.some((op) => op.text === '48 km/h')).toBe(true);
  });

  it('has a zone for each tab, found again from its centre', () => {
    const { zones } = layoutScreen(state(), halfEmPerGlyph);
    const tabs = zones.filter((zone) => zone.kind === 'tab');
    expect(tabs.map((zone) => zone.tab)).toEqual(HOME_SECTIONS.map((section) => section.id));
    for (const zone of tabs) expect(zoneAt(zones, ...centre(zone))).toBe(zone);
  });

  it.each(HOME_SECTIONS.map((section) => section.id))(
    'on the %s tab, keeps every zone on the screen and apart from the others',
    (tab) => {
      const { zones } = layoutScreen(state({ tab }), halfEmPerGlyph);
      for (const zone of zones) expect(inside(zone)).toBe(true);
      zones.forEach((a, i) => {
        for (const b of zones.slice(i + 1)) expect(overlap(a, b)).toBe(false);
      });
    },
  );

  it('has a zone for each item and for See all, opening that destination', () => {
    const content = screenContent('open-source', 'en');
    const { zones } = layoutScreen(state({ tab: 'open-source' }), halfEmPerGlyph);
    const items = zones.filter((zone) => zone.kind === 'item');
    expect(items.map((zone) => zone.href)).toEqual([
      ...content.items.map((item) => item.href),
      '/open-source',
    ]);
    expect(items).toHaveLength(HOME_LIMIT + 1);
  });

  it('finds nothing off the zones', () => {
    const { zones } = layoutScreen(state({ tab: 'blog' }), halfEmPerGlyph);
    expect(zoneAt(zones, -1, -1)).toBeNull();
    expect(zoneAt(zones, SCREEN_WIDTH - 1, SCREEN_HEIGHT - 1)).toBeNull();
  });

  it('draws each item name, tag and description', () => {
    const content: ScreenContent = {
      title: 'Projects',
      items: [
        { name: 'Just MLB', href: 'https://mlb.kihyun1998.com', description: 'Live scores' },
        { name: 'flutter_bin', meta: 'Flutter', href: 'https://pub.dev/packages/flutter_bin' },
      ],
    };
    const drawn = texts(layoutScreen(state({ tab: 'projects' }), halfEmPerGlyph, content).ops).map(
      (op) => op.text,
    );
    expect(drawn).toEqual(
      expect.arrayContaining(['Projects', 'Just MLB', 'Live scores', 'flutter_bin', 'Flutter']),
    );
  });

  it('fills the hovered zone and no other', () => {
    const plain = layoutScreen(state({ tab: 'projects' }), halfEmPerGlyph);
    const item = plain.zones.filter((zone) => zone.kind === 'item')[2];
    const hovered = layoutScreen(state({ tab: 'projects', hover: item.key }), halfEmPerGlyph);
    const fills = (ops: typeof plain.ops) => ops.filter((op) => op.type === 'rect');
    const added = fills(hovered.ops).filter(
      (rect) => !fills(plain.ops).some((other) => JSON.stringify(other) === JSON.stringify(rect)),
    );
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ x: item.x0, y: item.y0 });
    expect(hovered.zones).toEqual(plain.zones);
  });

  it('marks the open tab and no other', () => {
    const about = layoutScreen(state({ tab: 'about' }), halfEmPerGlyph);
    const blog = layoutScreen(state({ tab: 'blog' }), halfEmPerGlyph);
    const pill = (layout: typeof about, tab: string) => {
      const zone = layout.zones.find((z) => z.kind === 'tab' && z.tab === tab)!;
      return layout.ops.filter((op) => op.type === 'rect' && op.x === zone.x0 && op.y === zone.y0);
    };
    expect(pill(about, 'about')).toHaveLength(1);
    expect(pill(about, 'blog')).toHaveLength(0);
    expect(pill(blog, 'blog')).toHaveLength(1);
    expect(pill(blog, 'about')).toHaveLength(0);
  });

  it('draws a dark screen at night and a light one by day', () => {
    const background = (lighting: 'day' | 'night') => {
      const first = layoutScreen(state({ lighting }), halfEmPerGlyph).ops[0];
      return first.type === 'rect' ? first.color : '';
    };
    expect(background('day')).toBe('#f3f4f6');
    expect(background('night')).toBe('#0c0e12');
  });

  it('breaks the Identity Statement into lines that fit, losing no word', () => {
    const long = Array.from({ length: 40 }, (_, index) => `word${index}`).join(' ');
    const content: ScreenContent = { title: 'Ki Hyun Park', statement: long, items: [] };
    const drawn = texts(layoutScreen(state(), halfEmPerGlyph, content).ops);
    const lines = drawn.filter((op) => op.text.startsWith('word'));
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(line.x + halfEmPerGlyph(line.text, line.font)).toBeLessThanOrEqual(SCREEN_WIDTH - line.x);
    }
    expect(lines.map((line) => line.text).join(' ')).toBe(long);
  });

  it('shortens a name that would run into its tag', () => {
    const name = 'a_package_name_far_too_long_to_fit_in_one_column_of_the_screen';
    const content: ScreenContent = {
      title: 'Open Source',
      items: Array.from({ length: 4 }, (_, index) => ({
        name: index === 0 ? name : `short_${index}`,
        meta: 'Flutter',
        href: `https://example.com/${index}`,
      })),
    };
    const { ops, zones } = layoutScreen(state({ tab: 'open-source' }), halfEmPerGlyph, content);
    const drawn = texts(ops);
    const shortened = drawn.find((op) => op.text.endsWith('…'))!;
    const tag = drawn.find((op) => op.text === 'Flutter')!;
    expect(drawn.some((op) => op.text === name)).toBe(false);
    expect(name.startsWith(shortened.text.slice(0, -1))).toBe(true);
    expect(tag.align).toBe('right');
    expect(shortened.x + halfEmPerGlyph(shortened.text, shortened.font)).toBeLessThan(
      tag.x - halfEmPerGlyph(tag.text, tag.font),
    );
    expect(zones.filter((zone) => zone.kind === 'item')).toHaveLength(4);
  });
});

describe('the Cabin Screen settings page', () => {
  const night = (over: Partial<ScreenState> = {}) => state({ lighting: 'night', ...over });
  const page = (open: boolean, current: AmbientColour['id'] = 'purple'): ScreenState['settings'] => ({
    open,
    colours: AMBIENT_COLOURS,
    current,
  });
  const kinds = (zones: Zone[], kind: Zone['kind']) => zones.filter((zone) => zone.kind === kind);

  it('has a settings icon zone at night, on the status row left of the speed', () => {
    const { ops, zones } = layoutScreen(night(), halfEmPerGlyph);
    const icons = kinds(zones, 'settings');
    expect(icons).toHaveLength(1);
    const [icon] = icons;
    const speed = texts(ops).find((op) => op.text.endsWith('km/h'))!;
    expect(icon.x1).toBeLessThan(speed.x - halfEmPerGlyph(speed.text, speed.font));
    expect(icon.y0).toBeLessThan(speed.y);
    expect(icon.y1).toBeGreaterThan(speed.y);
    expect(icon.y1).toBeLessThanOrEqual(Math.min(...kinds(zones, 'tab').map((tab) => tab.y0)));
    expect(zoneAt(zones, ...centre(icon))).toBe(icon);
  });

  it('keeps the settings icon in one place whatever the speed reads, left of it up to 999 km/h', () => {
    const digitWidths = (text: string, font: string) =>
      [...text].reduce((sum, glyph) => sum + (glyph === '1' ? 0.3 : glyph === '8' ? 1.5 : 0.5), 0) *
      Number(/(\d+)px/.exec(font)![1]);
    for (const measure of [halfEmPerGlyph, digitWidths]) {
      const at = (speed: number) => {
        const { ops, zones } = layoutScreen(night({ speed }), measure);
        const speedText = texts(ops).find((op) => op.text.endsWith('km/h'))!;
        return { icon: kinds(zones, 'settings')[0], speedLeft: speedText.x - measure(speedText.text, speedText.font) };
      };
      const first = at(50).icon;
      for (const speed of [0, 5, 11, 42.6, 57.4, 88, 111, 888, 999]) {
        const { icon, speedLeft } = at(speed);
        expect(icon).toEqual(first);
        expect(icon.x1).toBeLessThan(speedLeft);
      }
    }
  });

  it('has no settings icon zone by day, the page open or not', () => {
    for (const open of [false, true]) {
      expect(layoutScreen(state({ settings: page(open) }), halfEmPerGlyph).zones.map((zone) => zone.kind)).not.toContain(
        'settings',
      );
    }
  });

  const pillAt = (layout: ReturnType<typeof layoutScreen>, zone: Zone) =>
    layout.ops.filter((op) => op.type === 'rect' && op.x === zone.x0 && op.y === zone.y0);

  it('shows the page at night: a zone per colour, its title and section, and no tab open', () => {
    const layout = layoutScreen(night({ tab: 'open-source', settings: page(true) }), halfEmPerGlyph);
    const colours = kinds(layout.zones, 'colour');
    expect(colours.map((zone) => (zone.kind === 'colour' ? zone.colour : null))).toEqual([
      'purple',
      'blue',
      'cyan',
      'green',
      'amber',
      'red',
      'pink',
    ]);
    for (const zone of colours) expect(zoneAt(layout.zones, ...centre(zone))).toBe(zone);
    const drawn = texts(layout.ops).map((op) => op.text);
    expect(drawn).toEqual(
      expect.arrayContaining(['Settings', 'Ambient light', 'Purple', 'Blue', 'Cyan', 'Green', 'Amber', 'Red', 'Pink']),
    );
    expect(drawn.some((text) => /footwell.*door bars.*dash strip/.test(text))).toBe(true);
    expect(kinds(layout.zones, 'item')).toEqual([]);
    for (const tab of kinds(layout.zones, 'tab')) expect(pillAt(layout, tab)).toEqual([]);
    expect(kinds(layout.zones, 'tab')).toHaveLength(HOME_SECTIONS.length);
    for (const zone of layout.zones) expect(inside(zone)).toBe(true);
    layout.zones.forEach((a, i) => {
      for (const b of layout.zones.slice(i + 1)) expect(overlap(a, b)).toBe(false);
    });
  });

  it('shows the open tab instead while the page is closed, and by day while it is open', () => {
    for (const shown of [night({ tab: 'open-source' }), state({ tab: 'open-source', settings: page(true) })]) {
      const layout = layoutScreen(shown, halfEmPerGlyph);
      expect(kinds(layout.zones, 'colour')).toEqual([]);
      expect(kinds(layout.zones, 'item')).toHaveLength(HOME_LIMIT + 1);
      expect(texts(layout.ops).map((op) => op.text)).not.toContain('Ambient light');
      const openTab = kinds(layout.zones, 'tab').find((zone) => zone.kind === 'tab' && zone.tab === 'open-source')!;
      expect(pillAt(layout, openTab)).toHaveLength(1);
    }
  });

  const ringsRound = (layout: ReturnType<typeof layoutScreen>, hex: string) => {
    const swatch = layout.ops.find((op) => op.type === 'rect' && op.color === hex)!;
    if (swatch.type !== 'rect') throw new Error('The swatch is not a fill.');
    return layout.ops.filter(
      (op) =>
        op.type === 'rect' &&
        op !== swatch &&
        op.width < SCREEN_WIDTH &&
        op.x < swatch.x &&
        op.y < swatch.y &&
        op.x + op.width > swatch.x + swatch.width &&
        op.y + op.height > swatch.y + swatch.height,
    );
  };
  const weight = (layout: ReturnType<typeof layoutScreen>, name: string) =>
    Number(texts(layout.ops).find((op) => op.text === name)!.font.split(' ')[0]);

  it('marks the current colour, by a ring and a bolder name, and no other', () => {
    for (const current of ['cyan', 'red'] as const) {
      const layout = layoutScreen(night({ settings: page(true, current) }), halfEmPerGlyph);
      for (const { id, name, hex } of AMBIENT_COLOURS) {
        const marked = id === current;
        expect(ringsRound(layout, hex).length > 0).toBe(marked);
        const others = AMBIENT_COLOURS.filter((colour) => colour.id !== current);
        if (marked) {
          for (const other of others) expect(weight(layout, name)).toBeGreaterThan(weight(layout, other.name));
        }
      }
    }
  });

  it('rings a hovered colour, changing no zone', () => {
    const plain = layoutScreen(night({ settings: page(true) }), halfEmPerGlyph);
    const hovered = layoutScreen(night({ settings: page(true), hover: 'colour:blue' }), halfEmPerGlyph);
    expect(ringsRound(plain, '#3c6bff')).toEqual([]);
    expect(ringsRound(hovered, '#3c6bff').length).toBeGreaterThan(0);
    expect(ringsRound(hovered, '#20c8ff')).toEqual([]);
    expect(hovered.zones).toEqual(plain.zones);
  });

  it('marks the icon as on while the page is open, and fills it on hover as the tabs are', () => {
    const icon = (layout: ReturnType<typeof layoutScreen>) => kinds(layout.zones, 'settings')[0];
    const closed = layoutScreen(night(), halfEmPerGlyph);
    const hovered = layoutScreen(night({ hover: 'settings' }), halfEmPerGlyph);
    const open = layoutScreen(night({ settings: page(true) }), halfEmPerGlyph);
    expect(pillAt(closed, icon(closed))).toEqual([]);
    expect(pillAt(hovered, icon(hovered))).toHaveLength(1);
    expect(pillAt(open, icon(open))).toHaveLength(1);
    expect(pillAt(open, icon(open))[0]).not.toEqual(pillAt(hovered, icon(hovered))[0]);
    expect(hovered.zones).toEqual(closed.zones);
  });
});
