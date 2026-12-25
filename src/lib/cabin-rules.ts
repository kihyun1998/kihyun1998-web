export const TAP_MAX_MOVE_PX = 5;
export const TAP_MAX_HOLD_MS = 400;

export type Pressable = 'screen' | DomeLight | CabinPart;

export type PressPoint = { x: number; y: number; at: number; on: Pressable | null };

export type Press = { start: PressPoint; end: PressPoint };

export function isDrag(start: { x: number; y: number }, end: { x: number; y: number }): boolean {
  return Math.hypot(end.x - start.x, end.y - start.y) > TAP_MAX_MOVE_PX;
}

export const TURN_MIN_RAD = 0.001;

export type OrbitAngles = { azimuth: number; polar: number };

export function hasTurned(from: OrbitAngles, to: OrbitAngles): boolean {
  return Math.abs(to.azimuth - from.azimuth) > TURN_MIN_RAD || Math.abs(to.polar - from.polar) > TURN_MIN_RAD;
}

export function isTap({ start, end }: Press): boolean {
  return (
    start.on !== null &&
    start.on === end.on &&
    !isDrag(start, end) &&
    end.at - start.at <= TAP_MAX_HOLD_MS
  );
}

export type Lighting = 'day' | 'night';

export type Home = 'cabin' | 'reading-home';

export type StoredHome = Home | null;

export type Visitor = {
  webgl: boolean;
  avif: boolean;
  frameTestFailed: boolean;
  reducedMotion: boolean;
  choice: StoredHome;
};

export function homeFor(visitor: Visitor): Home {
  if (!visitor.webgl || !visitor.avif || visitor.frameTestFailed) return 'reading-home';
  if (visitor.choice !== null) return visitor.choice;
  return visitor.reducedMotion ? 'reading-home' : 'cabin';
}

export const HINT_IDLE_MS = 3000;

export const ACTED_KEY = 'cabin-acted';

export const AMBIENT_KEY = 'cabin-ambient';

export const AMBIENT_COLOURS = [
  { id: 'purple', name: 'Purple', hex: '#8c3cff' },
  { id: 'blue', name: 'Blue', hex: '#3c6bff' },
  { id: 'cyan', name: 'Cyan', hex: '#20c8ff' },
  { id: 'green', name: 'Green', hex: '#2fe07a' },
  { id: 'amber', name: 'Amber', hex: '#ffa424' },
  { id: 'red', name: 'Red', hex: '#ff3b4e' },
  { id: 'pink', name: 'Pink', hex: '#ff4fc3' },
] as const;

export type AmbientColour = (typeof AMBIENT_COLOURS)[number];

export function ambientFor(stored: string | null): AmbientColour {
  return AMBIENT_COLOURS.find(({ id }) => id === stored) ?? AMBIENT_COLOURS[0];
}

export type HintState = {
  ready: boolean;
  idlePassed: boolean;
  acted: boolean;
  actedBefore: boolean;
  zoomed: boolean;
  lost: boolean;
};

export function showsHint(state: HintState): boolean {
  return (
    state.ready && state.idlePassed && !state.acted && !state.actedBefore && !state.zoomed && !state.lost
  );
}

export type Point = { x: number; y: number; z: number };

export type Bounds = { min: Point; max: Point };

// An orbit in OrbitControls' terms: the eye's fixed distance from the target
// and the range of its azimuth (around the y axis, 0 toward +z) and polar
// angle (from the y axis), in radians.
export type Orbit = {
  radius: number;
  minAzimuth: number;
  maxAzimuth: number;
  minPolar: number;
  maxPolar: number;
};

export const ORBIT_MARGIN = 0.02;

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

export function fitOrbit(bounds: Bounds, target: Point, margin = ORBIT_MARGIN): Orbit {
  const none = (wall: string) =>
    new RangeError(`The orbit around the target does not fit inside the bounds (${wall}).`);

  const radius = bounds.max.z - margin - target.z;
  if (!(radius > 0)) throw none('back wall');

  const highest = (bounds.max.y - margin - target.y) / radius;
  const lowest = (bounds.min.y + margin - target.y) / radius;
  if (highest < lowest || highest < -1 || lowest > 1) throw none('floor and ceiling');
  const minPolar = Math.acos(Math.min(highest, 1));
  const maxPolar = Math.acos(Math.max(lowest, -1));

  const level = minPolar <= Math.PI / 2 && maxPolar >= Math.PI / 2;
  const widest = radius * (level ? 1 : Math.max(Math.sin(minPolar), Math.sin(maxPolar)));
  const narrowest = radius * Math.min(Math.sin(minPolar), Math.sin(maxPolar));

  const right = bounds.max.x - margin - target.x;
  const left = target.x - (bounds.min.x + margin);
  if (right < 0 || left < 0) throw none('side walls');
  const toward = (room: number) => (room >= widest ? Math.PI : Math.asin(room / widest));

  const front = bounds.min.z + margin - target.z;
  if (front > narrowest) throw none('front wall');
  const pastFront = Math.acos(clamp(front / (front > 0 ? narrowest : widest), -1, 1));

  return {
    radius,
    minAzimuth: -Math.min(toward(left), pastFront),
    maxAzimuth: Math.min(toward(right), pastFront),
    minPolar,
    maxPolar,
  };
}

export function orbitAnglesAt(
  target: Point,
  radius: number,
  at: { x: number; y: number },
): { azimuth: number; polar: number } {
  const up = (at.y - target.y) / radius;
  if (!(Math.abs(up) <= 1)) throw new RangeError(`The orbit does not reach the height ${at.y}.`);
  const polar = Math.acos(up);
  const across = (at.x - target.x) / (radius * Math.sin(polar));
  if (!(Math.abs(across) <= 1)) throw new RangeError(`The orbit does not reach x ${at.x} at the height ${at.y}.`);
  return { azimuth: Math.asin(across), polar };
}

export function isNear(bounds: Bounds, point: Point, reach: number): boolean {
  const gap = (axis: keyof Point) =>
    Math.max(bounds.min[axis] - point[axis], 0, point[axis] - bounds.max[axis]);
  return Math.hypot(gap('x'), gap('y'), gap('z')) < reach;
}

export function fovFor(aspect: number, fov: number, minAcross: number): number {
  const half = (degrees: number) => Math.tan((degrees * Math.PI) / 360);
  const needed = (2 * Math.atan(half(minAcross) / aspect) * 180) / Math.PI;
  return Math.max(fov, needed);
}

export type LightmapDecoding = { colorSpace: 'srgb'; shaderDecodes: 1 | 2 };

export function lightmapDecoding(encoding: string | undefined): LightmapDecoding {
  if (encoding === 'srgb-twice') return { colorSpace: 'srgb', shaderDecodes: 1 };
  if (encoding === 'srgb-thrice') return { colorSpace: 'srgb', shaderDecodes: 2 };
  throw new Error(`The Cabin does not know the lightmap encoding ${JSON.stringify(encoding)}.`);
}

export const DOME_LIGHTS = ['domeLeft', 'domeRight'] as const;

export type DomeLight = (typeof DOME_LIGHTS)[number];

export const LAYERS = ['ambient', ...DOME_LIGHTS] as const;

export type Layer = (typeof LAYERS)[number];

export type LightmapTag = Lighting | Layer;

export type DomeLightsOn = Record<DomeLight, boolean>;

export type CabinLight = { lighting: Lighting } & DomeLightsOn;

export type DomeLightsReport = boolean | 'mixed';

export function domeLightsReport(light: DomeLightsOn): DomeLightsReport {
  if (light.domeLeft !== light.domeRight) return 'mixed';
  return light.domeLeft;
}

export function domeLightsAfterPress(report: DomeLightsReport): DomeLightsOn {
  const on = report !== true;
  return { domeLeft: on, domeRight: on };
}

export function layersFor(light: CabinLight): Layer[] {
  const layers: Layer[] = DOME_LIGHTS.filter((dome) => light[dome]);
  return light.lighting === 'night' ? ['ambient', ...layers] : layers;
}

export const CABIN_WINDOWS = ['windowLeft', 'windowRight'] as const;

export type CabinWindow = (typeof CABIN_WINDOWS)[number];

export const SUN_VISORS = ['visorLeft', 'visorRight'] as const;

export type SunVisor = (typeof SUN_VISORS)[number];

export const CABIN_PARTS = [...CABIN_WINDOWS, ...SUN_VISORS] as const;

export type CabinPart = (typeof CABIN_PARTS)[number];

export function isCabinPart(on: Pressable | null): on is CabinPart {
  return CABIN_PARTS.some((part) => part === on);
}

export type PartsDown = Record<CabinPart, boolean>;

export const PARTS_AT_REST: PartsDown = {
  windowLeft: false,
  windowRight: false,
  visorLeft: false,
  visorRight: false,
};

export function partsAfterPress(down: PartsDown, part: CabinPart): PartsDown {
  return { ...down, [part]: !down[part] };
}

export type LightDrawing<T> = { light: CabinLight; own: T; layers: Partial<Record<Layer, T>> };

export function lightToDraw<T>(
  asked: CabinLight,
  drawn: LightDrawing<T>,
  loaded: Partial<Record<LightmapTag, T>>,
): LightDrawing<T> {
  const askedOwn = loaded[asked.lighting];
  const light: CabinLight = {
    ...asked,
    lighting: askedOwn === undefined ? drawn.light.lighting : asked.lighting,
  };
  for (const dome of DOME_LIGHTS) {
    if (asked[dome] && loaded[dome] === undefined) light[dome] = drawn.light[dome];
  }
  const own = askedOwn ?? drawn.own;
  const layers: Partial<Record<Layer, T>> = {};
  for (const layer of layersFor(light)) {
    const map = loaded[layer] ?? drawn.layers[layer];
    if (map !== undefined) layers[layer] = map;
  }
  return { light, own, layers };
}

export type SurfaceTextureEntry = { tile: number; mean: number };

export function surfaceTexture({ tile, mean }: SurfaceTextureEntry): { repeat: number; colorGain: number } {
  if (!(tile > 0)) throw new RangeError(`A Cabin surface texture's tile must be positive, not ${tile}.`);
  if (!(mean > 0 && mean <= 1)) throw new RangeError(`A Cabin surface texture's mean must be in (0, 1], not ${mean}.`);
  return { repeat: 1 / tile, colorGain: 1 / mean };
}

export type Limit = (expire: () => void) => () => void;

export function stalledAsFailed<T>(pending: Promise<T>, limit: Limit, stalled: () => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const finish = (act: () => void) => {
      if (settled) return;
      settled = true;
      act();
    };
    const cancel = limit(() =>
      finish(() => {
        stalled();
        reject(new Error('It did not arrive within the time limit.'));
      }),
    );
    pending.then(
      (value) =>
        finish(() => {
          cancel();
          resolve(value);
        }),
      (error: unknown) =>
        finish(() => {
          cancel();
          reject(error);
        }),
    );
  });
}

type AskedFile = { address: string; leave: () => void };

export function fileAddresses() {
  const retries = new Map<string, number>();
  return {
    ask: (file: string): AskedFile => {
      const retry = retries.get(file) ?? 0;
      return {
        address: retry ? `${file}?retry=${retry}` : file,
        leave: () => {
          if ((retries.get(file) ?? 0) === retry) retries.set(file, retry + 1);
        },
      };
    },
  };
}
