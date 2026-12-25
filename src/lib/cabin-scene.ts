import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DRACOLoader, DRACO_GLTF_CONFIG } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import manifest from '../../public/cabin/manifest.json';
import shared from '../../tools/cabin/shared.json';
import {
  CABIN_WINDOWS,
  DOME_LIGHTS,
  LAYERS,
  PARTS_AT_REST,
  SUN_VISORS,
  ambientFor,
  fileAddresses,
  fitOrbit,
  fovFor,
  hasTurned,
  isCabinPart,
  isDrag,
  isNear,
  isTap,
  layersFor,
  lightToDraw,
  lightmapDecoding,
  orbitAnglesAt,
  partsAfterPress,
  stalledAsFailed,
  surfaceTexture,
  type AmbientColour,
  type Bounds,
  type CabinLight,
  type CabinPart,
  type CabinWindow,
  type DomeLight,
  type DomeLightsOn,
  type Layer,
  type LightDrawing,
  type SunVisor,
  type SurfaceTextureEntry,
  type Lighting,
  type LightmapTag,
  type Limit,
  type OrbitAngles,
  type PartsDown,
  type Pressable,
  type PressPoint,
  type LightmapDecoding,
} from './cabin-rules';
import {
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  layoutScreen,
  paintScreen,
  zoneAt,
  type ScreenState,
  type Zone,
} from './cabin-screen';
import { afterVisibleTime } from './cabin-cover';
import type { HomeSectionId } from './home';
import type { Language } from './i18n';

export type CabinEvents = {
  onReady: (light: CabinLight) => void;
  onView: (view: CabinView) => void;
  onFrameTestFailed: () => void;
  onError: (error: unknown) => void;
  onNavigate: (href: string) => void;
  onLit: (light: CabinLight) => void;
  onContextLost: () => void;
  onContextRestored: () => void;
  onFirstAct: () => void;
  onAmbientPick: (colour: AmbientColour) => void;
  onParts: (down: PartsDown) => void;
};

export type CabinView = { zoomed: boolean; tab: HomeSectionId; settings: boolean };

export type CabinStart = {
  lighting: Lighting;
  language: Language;
  tab: HomeSectionId | null;
  ambient: AmbientColour;
  fontFamily: string;
};

export type Cabin = {
  zoomOut: () => void;
  showTab: (tab: HomeSectionId) => void;
  setLighting: (lighting: Lighting) => void;
  setDomeLights: (on: DomeLightsOn) => void;
  setAmbientColour: (colour: AmbientColour) => void;
  pressPart: (part: CabinPart) => void;
  setLanguage: (language: Language) => void;
  dispose: () => void;
  probe?: () => CabinProbe;
};

export type CabinProbe = CabinLight & {
  gap: number;
  distance: number;
  azimuth: number;
  polar: number;
  zoomed: boolean;
  pixelRatio: number;
  tab: HomeSectionId;
  ambient: AmbientColour['id'];
  settingsOpen: boolean;
  paintCost: number;
  zones: { key: string; x: number; y: number }[];
  lenses: Record<DomeLight, { x: number; y: number }> | null;
};

const ASSETS = '/cabin/';
const addresses = fileAddresses();

const LIGHTMAP_LIMIT_MS = 15_000;

const EYE_BOUNDS: Bounds = {
  min: { x: -0.61, y: 0.82, z: -0.6 },
  max: { x: 0.61, y: 1.26, z: 0.07 },
};

const SEAT_BACKS = ['SeatBackLeft', 'SeatBackRight'];
const SEAT_BACK_NEAR = 0.12;

const WINDOWS: Record<CabinWindow, { glass: string; side: -1 | 1 }> = {
  windowLeft: { glass: 'GlassLeft', side: -1 },
  windowRight: { glass: 'GlassRight', side: 1 },
};
const SIDE_GLASS = CABIN_WINDOWS.map((part) => WINDOWS[part].glass);
const WINDOW_DROP = 0.2;
const WINDOW_LEAN = 0.235;
const WINDOW_SECONDS = 1.5;
const WINDOW_PRESS = { width: 0.036, height: 0.044, between: 0.001, under: 0.002, ahead: 0.004 };

const VISORS: Record<SunVisor, string> = { visorLeft: 'VisorLeft', visorRight: 'VisorRight' };
const VISOR_FLIP = THREE.MathUtils.degToRad(shared.visorFlipDegrees);
const VISOR_SECONDS = 0.45;

const ORBIT_LIFT = 0.21;

const OPENING_EYE = { x: -0.375, y: 1.14 };

const FOV = 60;
const MIN_FOV_ACROSS = 40;
const ZOOM_FILL_HEIGHT = 0.62;
const ZOOM_FILL_WIDTH = 0.9;
const ZOOM_MS = 900;

const LOOKS = {
  day: {
    light: 11,
    reflection: 0.4,
    ambient: 0,
    ambientGlow: 0,
    domeLight: 4,
    domeGlow: 0.6,
    top: '#4f8fd8',
    mid: '#cfe0ef',
    bot: '#8b8d86',
    fog: '#c8d6e3',
    fogNear: 60,
    fogFar: 420,
    sun: 2.8,
    sunColor: '#fff6ea',
    hemisphere: 1.1,
    environment: 0.7,
    lamps: 0,
  },
  night: {
    light: 9,
    reflection: 0.15,
    ambient: 1,
    ambientGlow: 1.6,
    domeLight: 4,
    domeGlow: 0.6,
    top: '#050817',
    mid: '#1b2347',
    bot: '#0e0f14',
    fog: '#151a2e',
    fogNear: 20,
    fogFar: 260,
    sun: 0.15,
    sunColor: '#8fa0ff',
    hemisphere: 0.12,
    environment: 0.1,
    lamps: 2.6,
  },
} satisfies Record<Lighting, object>;
const DOME_GLOW = '#fff1dc';
const LAMP_GLOW = '#ffd9a6';

type LightmapEntry = { file: string; scale: number; encoding: string };
const LIGHTMAPS: Record<LightmapTag, LightmapEntry> = manifest.lightmaps;
type LoadedLightmap = { texture: THREE.Texture; scale: number } & Pick<LightmapDecoding, 'shaderDecodes'>;
type LoadedLightmaps = Partial<Record<LightmapTag, LoadedLightmap>>;

const LAYER_STRENGTHS: Record<Layer, 'ambient' | 'domeLight'> = {
  ambient: 'ambient',
  domeLeft: 'domeLight',
  domeRight: 'domeLight',
};

const PIXEL_RATIOS = [2, 1.5, 1.25, 1];
const STEP_DOWN_MS = 20;
const FRAME_BUDGET_MS = 1000 / 30;
const TEST_WARM_FRAMES = 3;
const TEST_FRAMES = 12;
const GOVERNOR_EVERY = 30;
const GOVERNOR_FRAMES = 5;

const SKY_RADIUS = 900;
const FAR = 1500;
const REFLECTION_EYE = new THREE.Vector3(0, 1.15, -0.2);

const SPEED = 13.9;
const speedAt = (now: number) => SPEED * (1 + 0.15 * Math.sin(now / 9000));
const STATUS_EVERY = 1000;
const SEGMENT = 360;
const ROAD_CENTRE = -1.75;

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];

type Street = {
  scene: THREE.Scene;
  sky: THREE.Mesh;
  advance: (distance: number) => void;
  setLighting: (lighting: Lighting) => void;
};

type Placed = {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color?: string;
  speed?: number;
};

function buildStreet(): Street {
  const scene = new THREE.Scene();
  const fog = new THREE.Fog('#000000', 1, 2);
  scene.fog = fog;

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(SKY_RADIUS, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color() },
        mid: { value: new THREE.Color() },
        bot: { value: new THREE.Color() },
      },
      vertexShader:
        'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 top, mid, bot; varying vec3 vP;
        void main(){ float y = normalize(vP).y;
          vec3 c = y > 0. ? mix(mid, top, smoothstep(0., .5, y)) : mix(mid, bot, smoothstep(0., .1, -y));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  scene.add(sky);

  const hemisphere = new THREE.HemisphereLight('#dfe8f5', '#4a4a44');
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight();
  sun.position.set(-40, 60, -30);
  scene.add(sun);

  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = roadCanvas.height = 512;
  const paint = roadCanvas.getContext('2d')!;
  paint.fillStyle = '#3a3c40';
  paint.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 50 + Math.random() * 30;
    paint.fillStyle = `rgb(${v},${v},${v + 3})`;
    paint.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  paint.fillStyle = '#e9e9e4';
  for (const x of [128, 384]) for (let y = 0; y < 512; y += 128) paint.fillRect(x - 3, y, 6, 64);
  paint.fillStyle = '#d8b54a';
  paint.fillRect(254, 0, 4, 512);
  paint.fillRect(262, 0, 4, 512);
  const roadTexture = new THREE.CanvasTexture(roadCanvas);
  roadTexture.colorSpace = THREE.SRGBColorSpace;
  roadTexture.wrapS = roadTexture.wrapT = THREE.RepeatWrapping;
  roadTexture.repeat.set(1, SEGMENT / 16);
  roadTexture.anisotropy = 8;

  const flat = (width: number, depth: number, material: THREE.Material, x: number, y: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, depth === SEGMENT ? -SEGMENT / 2 + 20 : 0);
    scene.add(mesh);
  };
  flat(14, SEGMENT, new THREE.MeshStandardMaterial({ map: roadTexture, roughness: 0.9 }), ROAD_CENTRE, 0);
  flat(2000, 2000, new THREE.MeshStandardMaterial({ color: '#5d6457', roughness: 1 }), 0, -0.02);
  const pavement = new THREE.MeshStandardMaterial({ color: '#9a9a96', roughness: 0.95 });
  const kerb = new THREE.MeshStandardMaterial({ color: '#b8b8b2', roughness: 0.8 });
  for (const side of [-1, 1]) {
    flat(5, SEGMENT, pavement, ROAD_CENTRE + side * 9.5, 0.12);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.14, SEGMENT), kerb);
    edge.position.set(ROAD_CENTRE + side * 7.05, 0.07, -SEGMENT / 2 + 20);
    scene.add(edge);
  }

  const rows: { mesh: THREE.InstancedMesh; items: Placed[] }[] = [];
  const row = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    count: number,
    place: (index: number) => Placed,
  ) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    const items = Array.from({ length: count }, (_, index) => place(index));
    const color = new THREE.Color();
    items.forEach((item, index) => {
      if (item.color) mesh.setColorAt(index, color.set(item.color));
    });
    scene.add(mesh);
    rows.push({ mesh, items });
  };
  const side = (index: number) => (index % 2 ? 1 : -1);
  const along = (index: number, count: number, offset: number) => -(index / count) * SEGMENT + offset;

  const tones = ['#d9d4cb', '#c4c8cc', '#e6e2da', '#b9bec4', '#cfc6b8', '#a9aeb5'];
  row(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.75 }), 80, (i) => {
    const height = 8 + Math.random() * 38;
    const width = 10 + Math.random() * 14;
    return {
      x: ROAD_CENTRE + side(i) * (16 + width / 2 + Math.random() * 6),
      y: height / 2,
      z: along(i, 80, 20),
      sx: width,
      sy: height,
      sz: 10 + Math.random() * 10,
      color: tones[i % tones.length],
    };
  });
  row(
    new THREE.CylinderGeometry(0.12, 0.16, 1, 6),
    new THREE.MeshStandardMaterial({ color: '#5a4636', roughness: 1 }),
    60,
    (i) => ({ x: ROAD_CENTRE + side(i) * 8.6, y: 1.4, z: along(i, 60, 20), sx: 1, sy: 2.8, sz: 1 }),
  );
  row(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: '#4f6b3e', roughness: 1, flatShading: true }),
    60,
    (i) => {
      const size = 1.6 + Math.random() * 0.7;
      return { x: ROAD_CENTRE + side(i) * 8.6, y: 3.8, z: along(i, 60, 20), sx: size, sy: size * 1.15, sz: size };
    },
  );
  row(
    new THREE.CylinderGeometry(0.07, 0.09, 1, 8),
    new THREE.MeshStandardMaterial({ color: '#3b3d41', roughness: 0.6, metalness: 0.4 }),
    30,
    (i) => ({ x: ROAD_CENTRE + side(i) * 7.6, y: 4, z: along(i, 30, 8), sx: 1, sy: 8, sz: 1 }),
  );
  const lampHeads = new THREE.MeshStandardMaterial({ color: '#222222', emissive: LAMP_GLOW });
  row(new THREE.BoxGeometry(1, 1, 1), lampHeads, 30, (i) => ({
    x: ROAD_CENTRE + side(i) * 6.6,
    y: 7.9,
    z: along(i, 30, 8),
    sx: 1.4,
    sy: 0.12,
    sz: 0.4,
  }));
  const paints = ['#cfd3d8', '#2a2c30', '#8a1c1c', '#f2f2f0', '#3a4f6a', '#5b5e63'];
  row(
    new RoundedBoxGeometry(1, 1, 1, 3, 0.25),
    new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.5 }),
    6,
    (i) => ({
      x: ROAD_CENTRE - 1.75 - (i % 2) * 3.5,
      y: 0.75,
      z: along(i, 6, 0),
      sx: 1.9,
      sy: 1.4,
      sz: 4.4,
      color: paints[i],
      speed: -SPEED,
    }),
  );

  const matrix = new THREE.Matrix4();
  const upright = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const advance = (distance: number) => {
    roadTexture.offset.y += distance / 16;
    for (const { mesh, items } of rows) {
      items.forEach((item, index) => {
        item.z += distance * (1 - (item.speed ?? 0) / SPEED);
        if (item.z > 30) item.z -= SEGMENT;
        if (item.z < -SEGMENT + 30) item.z += SEGMENT;
        position.set(item.x, item.y, item.z);
        mesh.setMatrixAt(index, matrix.compose(position, upright, scale.set(item.sx, item.sy, item.sz)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  advance(0);

  const setLighting = (lighting: Lighting) => {
    const look = LOOKS[lighting];
    const { uniforms } = sky.material as THREE.ShaderMaterial;
    uniforms.top.value.set(look.top);
    uniforms.mid.value.set(look.mid);
    uniforms.bot.value.set(look.bot);
    fog.color.set(look.fog);
    fog.near = look.fogNear;
    fog.far = look.fogFar;
    sun.intensity = look.sun;
    sun.color.set(look.sunColor);
    hemisphere.intensity = look.hemisphere;
    scene.environmentIntensity = look.environment;
    lampHeads.emissiveIntensity = look.lamps;
  };

  return { scene, sky, advance, setLighting };
}

// The lines in three.js's lightmap and environment chunk that add the
// environment's diffuse light and that turn the lightmap's texel into light.
const ENVIRONMENT_DIFFUSE = 'iblIrradiance += getIBLIrradiance( geometryNormal );';
const LIGHTMAP_LIGHT = 'vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;';
const LAYER_SLOTS = LAYERS.map((layer) => {
  const name = `cabin${layer[0].toUpperCase()}${layer.slice(1)}`;
  return { layer, mapName: `${name}Map`, lightName: `${name}Light`, decodesName: `${name}Decodes` };
});
const CABIN_LIGHT_CHUNK = THREE.ShaderChunk.lights_fragment_maps
  .replace(ENVIRONMENT_DIFFUSE, '')
  .replace(
    LIGHTMAP_LIGHT,
    `vec3 lightMapIrradiance = cabinDecoded( lightMapTexel, cabinOwnDecodes ) * lightMapIntensity${LAYER_SLOTS.map(
      ({ mapName, lightName, decodesName }) =>
        `\n      + cabinDecoded( texture2D( ${mapName}, vLightMapUv ), ${decodesName} ) * ${lightName}`,
    ).join('')};`,
  );
const CABIN_LIGHT_PARS = `uniform int cabinOwnDecodes;
${LAYER_SLOTS.map(
  ({ mapName, lightName, decodesName }) =>
    `uniform sampler2D ${mapName};\nuniform vec3 ${lightName};\nuniform int ${decodesName};\n`,
).join('')}vec3 cabinDecoded( vec4 texel, int decodes ) {
  vec4 once = sRGBTransferEOTF( texel );
  return decodes == 2 ? sRGBTransferEOTF( once ).rgb : once.rgb;
}
`;

type Decodes = { value: LightmapDecoding['shaderDecodes'] };
type LayerUniforms = (typeof LAYER_SLOTS)[number] & {
  map: { value: THREE.Texture };
  light: { value: THREE.Color };
  decodes: Decodes;
};

function cabinLight(shader: ShaderParts, ownDecodes: Decodes, layers: readonly LayerUniforms[]) {
  shader.uniforms.cabinOwnDecodes = ownDecodes;
  for (const { mapName, map, lightName, light, decodesName, decodes } of layers) {
    shader.uniforms[mapName] = map;
    shader.uniforms[lightName] = light;
    shader.uniforms[decodesName] = decodes;
  }
  shader.fragmentShader =
    CABIN_LIGHT_PARS + shader.fragmentShader.replace('#include <lights_fragment_maps>', CABIN_LIGHT_CHUNK);
}

// The lines in three.js's standard material shaders that apply the colour map
// and that set the vertex's position.
const MAP_LINE = '#include <map_fragment>';
const BEGIN_VERTEX_LINE = '#include <begin_vertex>';
type ShaderParts = { vertexShader: string; fragmentShader: string; uniforms: Record<string, { value: unknown }> };
const PROJECTED_VARYINGS = 'varying vec3 vProjectedPosition;\nvarying vec3 vProjectedNormal;';

function projectedMap(shader: ShaderParts, repeat: number) {
  shader.uniforms.projectedRepeat = { value: repeat };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${PROJECTED_VARYINGS}`)
    .replace(
      BEGIN_VERTEX_LINE,
      `${BEGIN_VERTEX_LINE}\nvProjectedPosition = position;\nvProjectedNormal = normal;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${PROJECTED_VARYINGS}\nuniform float projectedRepeat;`)
    .replace(
      MAP_LINE,
      `vec3 projectedWeight = pow(abs(normalize(vProjectedNormal)), vec3(4.0));
      projectedWeight /= dot(projectedWeight, vec3(1.0));
      vec3 projectedAt = vProjectedPosition * projectedRepeat;
      diffuseColor *= texture2D(map, projectedAt.zy) * projectedWeight.x
        + texture2D(map, projectedAt.xz) * projectedWeight.y
        + texture2D(map, projectedAt.xy) * projectedWeight.z;`,
    );
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

type Life = { readonly disposed: boolean; add: (cleanup: () => void) => void };

type ScreenView = Pick<ScreenState, 'tab' | 'language' | 'lighting' | 'hover' | 'settings'>;

function cabinScreen(
  renderer: THREE.WebGLRenderer,
  fontFamily: string,
  read: () => ScreenView,
  life: Life,
  onPaint?: (ms: number) => void,
) {
  const canvas = document.createElement('canvas');
  canvas.width = SCREEN_WIDTH;
  canvas.height = SCREEN_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The Cabin Screen has no 2D canvas to draw on.');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const measure = (text: string, font: string) => {
    context.font = `${font} ${fontFamily}`;
    return context.measureText(text).width;
  };
  let zones: Zone[] = [];
  let painted = '';
  const paint = () => {
    const began = onPaint ? performance.now() : 0;
    const state: ScreenState = {
      ...read(),
      time: new Date().toTimeString().slice(0, 5),
      speed: speedAt(performance.now()) * 3.6,
    };
    const layout = layoutScreen(state, measure);
    zones = layout.zones;
    const next = JSON.stringify(layout.ops);
    if (next === painted) return;
    painted = next;
    paintScreen(context, layout.ops, fontFamily);
    texture.needsUpdate = true;
    onPaint?.(performance.now() - began);
  };
  const repaint = () => {
    painted = '';
    paint();
  };
  const status = window.setInterval(paint, STATUS_EVERY);
  document.fonts.addEventListener('loadingdone', repaint);
  life.add(() => {
    window.clearInterval(status);
    document.fonts.removeEventListener('loadingdone', repaint);
  });
  return { texture, paint, zones: () => zones };
}

const domeLightNamed = (name: string) => DOME_LIGHTS.find((dome) => dome === name);

function dressCabin(cabin: THREE.Object3D, screenTexture: THREE.Texture) {
  const lit: THREE.MeshStandardMaterial[] = [];
  const domes = new Map<THREE.Object3D, DomeLight>();
  let screen: THREE.Mesh | null = null;
  cabin.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.name === 'Screen') {
      (mesh.material as THREE.Material).dispose();
      mesh.material = new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false });
      screen = mesh;
      return;
    }
    if (SIDE_GLASS.includes(mesh.name)) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      lit.push(material as THREE.MeshStandardMaterial);
      const dome = domeLightNamed(material.name);
      if (dome) domes.set(mesh, dome);
    }
  });
  if (!screen) throw new Error('The cabin has no mesh named Screen.');
  for (const dome of DOME_LIGHTS) {
    if (![...domes.values()].includes(dome)) throw new Error(`The cabin has no mesh drawn in the ${dome} material.`);
  }
  const screenMesh: THREE.Mesh = screen;
  const seatBacks = SEAT_BACKS.map((name) => {
    const part = cabin.getObjectByName(name);
    if (!part) throw new Error(`The cabin has no mesh named ${name}.`);
    return { part, box: new THREE.Box3().setFromObject(part) };
  });
  return { lit, screen: screenMesh, domes, seatBacks, parts: movingParts(cabin, screenMesh) };
}

type Moving = { part: CabinPart; seconds: number; place: (at: number) => void; at: number };

type SetPressable = (mesh: THREE.Mesh, part: CabinPart) => void;

function meshNamed(cabin: THREE.Object3D, name: string) {
  const mesh = cabin.getObjectByName(name);
  if (!(mesh instanceof THREE.Mesh)) throw new Error(`The cabin has no mesh named ${name}.`);
  return mesh;
}

function sideWindows(cabin: THREE.Object3D, screen: THREE.Mesh, setPressable: SetPressable) {
  const pressArea = (mesh: THREE.Mesh, part: CabinPart) => {
    mesh.visible = false;
    cabin.add(mesh);
    setPressable(mesh, part);
  };
  const screenBox = new THREE.Box3().setFromObject(screen);
  return CABIN_WINDOWS.map((part): Moving => {
    const { glass, side } = WINDOWS[part];
    const pane = meshNamed(cabin, glass);
    pressArea(pane.clone(), part);
    const button = new THREE.Mesh(new THREE.PlaneGeometry(WINDOW_PRESS.width, WINDOW_PRESS.height));
    screenBox.getCenter(button.position);
    button.position.x += (side * (WINDOW_PRESS.width + WINDOW_PRESS.between)) / 2;
    button.position.y = screenBox.min.y - WINDOW_PRESS.under - WINDOW_PRESS.height / 2;
    button.position.z += WINDOW_PRESS.ahead;
    pressArea(button, part);
    const up = pane.position.clone();
    const place = (at: number) => {
      const drop = WINDOW_DROP * at;
      pane.position.set(up.x + side * WINDOW_LEAN * drop, up.y - drop, up.z);
    };
    return { part, seconds: WINDOW_SECONDS, place, at: 0 };
  });
}

function sunVisors(cabin: THREE.Object3D, setPressable: SetPressable) {
  return SUN_VISORS.map((part): Moving => {
    const mesh = meshNamed(cabin, VISORS[part]);
    setPressable(mesh, part);
    const stowed = mesh.quaternion.clone();
    const place = (at: number) => {
      mesh.quaternion.copy(stowed);
      mesh.rotateX(VISOR_FLIP * at);
    };
    return { part, seconds: VISOR_SECONDS, place, at: 0 };
  });
}

function movingParts(cabin: THREE.Object3D, screen: THREE.Mesh) {
  const stillness = window.matchMedia('(prefers-reduced-motion: reduce)');
  const meshes = new Map<THREE.Object3D, CabinPart>();
  const setPressable: SetPressable = (mesh, part) => meshes.set(mesh, part);
  const moving = [...sideWindows(cabin, screen, setPressable), ...sunVisors(cabin, setPressable)];
  const advance = (down: PartsDown, seconds: number) => {
    for (const each of moving) {
      const goal = down[each.part] ? 1 : 0;
      if (each.at === goal) continue;
      const step = stillness.matches ? 1 : seconds / each.seconds;
      each.at += THREE.MathUtils.clamp(goal - each.at, -step, step);
      each.place(THREE.MathUtils.smoothstep(each.at, 0, 1));
    }
  };
  const covered = (ray: THREE.Raycaster, hit: THREE.Intersection) => {
    const solid: THREE.Object3D[] = [];
    cabin.traverseVisible((object) => {
      if (object !== hit.object && !SIDE_GLASS.includes(object.name)) solid.push(object);
    });
    return ray.intersectObjects(solid, false).some(({ distance }) => distance < hit.distance);
  };
  return { meshes, advance, covered };
}

type Fetch = { loaded: Promise<THREE.Texture>; leave: () => void; limited?: Promise<THREE.Texture> };

function textureLoader(renderer: THREE.WebGLRenderer, life: Life) {
  const cached = new Map<string, Fetch>();
  const inFlight = new Set<Fetch>();
  const limits = new Set<() => void>();
  life.add(() => {
    for (const cancel of limits) cancel();
    for (const fetched of inFlight) fetched.leave();
  });
  const request = (file: string, dress: (texture: THREE.Texture) => void): Fetch => {
    const known = cached.get(file);
    if (known) return known;
    const asked = addresses.ask(file);
    const loaded = new THREE.TextureLoader().loadAsync(ASSETS + asked.address).then((texture) => {
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      dress(texture);
      if (life.disposed) texture.dispose();
      else life.add(() => texture.dispose());
      return texture;
    });
    const fetched: Fetch = { loaded, leave: asked.leave };
    inFlight.add(fetched);
    loaded.then(
      () => inFlight.delete(fetched),
      () => {
        inFlight.delete(fetched);
        if (cached.get(file) === fetched) cached.delete(file);
      },
    );
    cached.set(file, fetched);
    return fetched;
  };
  const drop = (file: string, fetched: Fetch) => {
    if (cached.get(file) !== fetched) return;
    cached.delete(file);
    if (inFlight.has(fetched)) fetched.leave();
  };
  const limit: Limit = (expire) => {
    const cancel = afterVisibleTime(document, LIGHTMAP_LIMIT_MS, () => {
      limits.delete(cancel);
      expire();
    });
    limits.add(cancel);
    return () => {
      limits.delete(cancel);
      cancel();
    };
  };
  const load = (file: string, dress: (texture: THREE.Texture) => void) => request(file, dress).loaded;
  const loadLimited = (file: string, dress: (texture: THREE.Texture) => void) => {
    const fetched = request(file, dress);
    fetched.limited ??= stalledAsFailed(fetched.loaded, limit, () => drop(file, fetched));
    return fetched.limited;
  };
  return { load, loadLimited };
}

type LoadTexture = ReturnType<typeof textureLoader>['load'];

function lightmapLoader(load: LoadTexture) {
  const lightmap = async (tag: LightmapTag): Promise<LoadedLightmap> => {
    const entry = LIGHTMAPS[tag];
    const { colorSpace, shaderDecodes } = lightmapDecoding(entry.encoding);
    const texture = await load(entry.file, (light) => {
      light.flipY = false;
      light.channel = 1;
      light.colorSpace = colorSpace;
    });
    return { texture, scale: entry.scale, shaderDecodes };
  };
  const kept = (tags: LightmapTag[]): Promise<LoadedLightmaps> =>
    Promise.all(
      tags.map((tag) =>
        lightmap(tag).then(
          (loaded) => [[tag, loaded]],
          (error) => {
            console.error(`The Cabin could not load its ${tag} lightmap.`, error);
            return [];
          },
        ),
      ),
    ).then((entries) => Object.fromEntries(entries.flat()));
  return { lightmap, kept };
}

type Glow = { material: THREE.MeshStandardMaterial; level: 'ambientGlow' | 'domeGlow'; on?: DomeLight };

function cabinLighting(
  lit: THREE.MeshStandardMaterial[],
  cabinScene: THREE.Scene,
  street: Street,
  pmrem: THREE.PMREMGenerator,
  ambient: string,
  isLost: () => boolean,
  life: Life,
  onLit: (light: CabinLight) => void,
) {
  const noLight = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  noLight.needsUpdate = true;
  life.add(() => noLight.dispose());
  const layers: LayerUniforms[] = LAYER_SLOTS.map((slot) => ({
    ...slot,
    map: { value: noLight },
    light: { value: new THREE.Color(0, 0, 0) },
    decodes: { value: 1 },
  }));
  const ownDecodes: Decodes = { value: 1 };
  const colours: Record<Layer, THREE.Color> = {
    ambient: new THREE.Color(ambient),
    domeLeft: new THREE.Color(DOME_GLOW),
    domeRight: new THREE.Color(DOME_GLOW),
  };
  const levels: Record<Layer, number> = { ambient: 0, domeLeft: 0, domeRight: 0 };
  const shine = ({ layer, light }: LayerUniforms) => light.value.copy(colours[layer]).multiplyScalar(levels[layer]);
  const shade = (shader: ShaderParts) => cabinLight(shader, ownDecodes, layers);
  const glows: Glow[] = [];
  for (const material of lit) {
    const dome = domeLightNamed(material.name);
    material.onBeforeCompile = shade;
    material.customProgramCacheKey = () => 'cabin-light';
    if (material.name === 'strip' || material.name === 'ambient') {
      material.emissive.copy(colours.ambient);
      glows.push({ material, level: 'ambientGlow' });
    } else if (dome) {
      material.emissive.set(DOME_GLOW);
      glows.push({ material, level: 'domeGlow', on: dome });
    }
  }
  let reflection: THREE.WebGLRenderTarget | null = null;
  life.add(() => reflection?.dispose());
  const captureReflection = () => {
    reflection?.dispose();
    reflection = isLost() ? null : pmrem.fromScene(street.scene, 0.04, 0.1, FAR, { position: REFLECTION_EYE });
    cabinScene.environment = reflection?.texture ?? null;
  };

  let litStreet: Lighting | null = null;
  const light = ({ light: which, ...maps }: LightDrawing<LoadedLightmap>) => {
    const look = LOOKS[which.lighting];
    const strength = ({ scale }: LoadedLightmap) => look.light * scale * Math.PI;
    if (litStreet !== which.lighting) {
      litStreet = which.lighting;
      street.setLighting(which.lighting);
      captureReflection();
      cabinScene.environmentIntensity = look.reflection;
    }
    ownDecodes.value = maps.own.shaderDecodes;
    for (const material of lit) {
      material.lightMap = maps.own.texture;
      material.lightMapIntensity = strength(maps.own);
    }
    for (const slot of layers) {
      const loaded = maps.layers[slot.layer];
      slot.map.value = loaded?.texture ?? noLight;
      slot.decodes.value = loaded?.shaderDecodes ?? 1;
      levels[slot.layer] = loaded ? look[LAYER_STRENGTHS[slot.layer]] * strength(loaded) : 0;
      shine(slot);
    }
    for (const { material, level, on } of glows) {
      material.emissiveIntensity = on && !which[on] ? 0 : look[level];
    }
    onLit(which);
  };
  const lost = () => reflection?.dispose();
  const restored = () => {
    if (litStreet !== null) captureReflection();
  };
  const setAmbient = (hex: string) => {
    colours.ambient.set(hex);
    for (const slot of layers) if (slot.layer === 'ambient') shine(slot);
    for (const { material, level } of glows) if (level === 'ambientGlow') material.emissive.copy(colours.ambient);
  };
  return { shade, light, lost, restored, setAmbient };
}

function surfaceTiles(
  lit: THREE.MeshStandardMaterial[],
  shade: (shader: ShaderParts) => void,
  load: LoadTexture,
  life: Life,
) {
  const tile = (file: string) =>
    load(file, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    });
  const textures: Record<string, SurfaceTextureEntry & { file: string }> = manifest.textures;
  for (const [name, kind] of Object.entries(manifest.surfaces as Record<string, string>)) {
    const entry = textures[kind];
    const materials = new Set(lit.filter((material) => material.name === name));
    if (!entry || materials.size === 0) {
      console.error(`The Cabin cannot give ${name} the surface texture ${kind}.`);
      continue;
    }
    const { repeat, colorGain } = surfaceTexture(entry);
    tile(entry.file)
      .then((map) => {
        if (life.disposed) return;
        for (const material of materials) {
          material.map = map;
          material.color.multiplyScalar(colorGain);
          material.onBeforeCompile = (shader) => {
            shade(shader);
            projectedMap(shader, repeat);
          };
          material.customProgramCacheKey = () => 'cabin-light-projected';
          material.needsUpdate = true;
        }
      })
      .catch((error) => console.error(`The Cabin could not load the surface texture ${kind}.`, error));
  }
}

function cabinCamera(
  screen: THREE.Mesh,
  renderer: THREE.WebGLRenderer,
  container: HTMLElement,
  life: Life,
  onZoom: (zoomed: boolean) => void,
) {
  const canvas = renderer.domElement;
  const screenBox = new THREE.Box3().setFromObject(screen);
  const screenCentre = screenBox.getCenter(new THREE.Vector3());
  const target = screenCentre.clone();
  target.y += ORBIT_LIFT;
  const screenSize = screenBox.getSize(new THREE.Vector3());
  const orbit = fitOrbit(EYE_BOUNDS, target);
  const opening = orbitAnglesAt(target, orbit.radius, OPENING_EYE);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, FAR);
  camera.position
    .setFromSphericalCoords(
      orbit.radius,
      THREE.MathUtils.clamp(opening.polar, orbit.minPolar, orbit.maxPolar),
      THREE.MathUtils.clamp(opening.azimuth, orbit.minAzimuth, orbit.maxAzimuth),
    )
    .add(target);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.45;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.cursorStyle = 'grab';
  controls.minDistance = controls.maxDistance = orbit.radius;
  controls.minPolarAngle = orbit.minPolar;
  controls.maxPolarAngle = orbit.maxPolar;
  controls.minAzimuthAngle = orbit.minAzimuth;
  controls.maxAzimuthAngle = orbit.maxAzimuth;
  controls.update();
  life.add(() => controls.dispose());
  const view = camera.clone();

  const resize = () => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    renderer.setSize(width, height);
    camera.aspect = view.aspect = width / height;
    camera.fov = view.fov = fovFor(view.aspect, FOV, MIN_FOV_ACROSS);
    camera.updateProjectionMatrix();
    view.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);
  life.add(() => window.removeEventListener('resize', resize));

  const keepInside = (eye: THREE.Vector3) => {
    let keep = 1;
    for (const axis of ['x', 'y', 'z'] as const) {
      const from = target[axis];
      const low = EYE_BOUNDS.min[axis];
      const high = EYE_BOUNDS.max[axis];
      if (eye[axis] < low) keep = Math.min(keep, (low - from) / (eye[axis] - from));
      else if (eye[axis] > high) keep = Math.min(keep, (high - from) / (eye[axis] - from));
    }
    if (keep < 1) eye.sub(target).multiplyScalar(Math.max(0.05, keep)).add(target);
  };

  let zoomed = false;
  let zoom = 0;
  let zoomFrom = 0;
  let zoomStart = 0;
  const setZoomed = (next: boolean) => {
    if (zoomed === next) return;
    zoomed = next;
    zoomFrom = zoom;
    zoomStart = performance.now();
    controls.enabled = !next;
    controls.cursorStyle = next ? 'auto' : 'grab';
    onZoom(zoomed);
  };

  const near = new THREE.Vector3();
  const look = new THREE.Vector3();
  const sway = new THREE.Vector3();
  const place = (now: number) => {
    controls.update();
    view.position.copy(camera.position);
    keepInside(view.position);

    const progress = Math.min(1, (now - zoomStart) / ZOOM_MS);
    const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
    zoom = zoomFrom + ((zoomed ? 1 : 0) - zoomFrom) * eased;
    if (zoom > 0) {
      const tangent = Math.tan(THREE.MathUtils.degToRad(view.fov / 2));
      const reach = Math.max(
        screenSize.y / (2 * tangent * ZOOM_FILL_HEIGHT),
        screenSize.x / (2 * tangent * view.aspect * ZOOM_FILL_WIDTH),
      );
      near.copy(screenCentre);
      near.z += Math.min(reach, orbit.radius);
      view.position.lerp(near, zoom);
    }
    view.lookAt(look.lerpVectors(target, screenCentre, zoom));
    sway.set(
      Math.sin(now / 1300) * 0.004,
      Math.sin(now / 470) * 0.002 + Math.sin(now / 1900) * 0.002,
      0,
    );
    view.position.add(sway);
    view.updateMatrixWorld();
  };

  return { camera, controls, view, target, screenBox, place, zoomed: () => zoomed, setZoomed };
}

function cabinInput(
  canvas: HTMLCanvasElement,
  view: THREE.Camera,
  screen: THREE.Mesh,
  domes: Map<THREE.Object3D, DomeLight>,
  parts: ReturnType<typeof movingParts>,
  zones: () => Zone[],
  zoomed: () => boolean,
  orbit: () => OrbitAngles,
  on: {
    zoomOut: () => void;
    hover: (key: string | null) => void;
    navigate: (href: string) => void;
    press: (tab: HomeSectionId | null) => void;
    pressSettings: () => void;
    pickColour: (colour: AmbientColour['id']) => void;
    pressDome: (dome: DomeLight) => void;
    pressPart: (part: CabinPart) => void;
    firstAct: () => void;
  },
  life: Life,
) {
  const escape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') on.zoomOut();
  };
  window.addEventListener('keydown', escape);
  life.add(() => window.removeEventListener('keydown', escape));

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pressable = [screen, ...domes.keys(), ...parts.meshes.keys()];
  const pressableAt = (hit: THREE.Intersection | undefined): Pressable | null => {
    if (!hit) return null;
    const part = parts.meshes.get(hit.object);
    if (part) return parts.covered(ray, hit) ? null : part;
    return domes.get(hit.object) ?? 'screen';
  };
  const pointAt = (event: PointerEvent): { press: PressPoint; zone: Zone | null } => {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    ray.setFromCamera(pointer, view);
    const hit = ray.intersectObjects(pressable, false)[0];
    const on = pressableAt(hit);
    const uv = on === 'screen' ? hit.uv : undefined;
    return {
      press: { x: event.clientX, y: event.clientY, at: performance.now(), on },
      zone: uv ? zoneAt(zones(), uv.x * SCREEN_WIDTH, uv.y * SCREEN_HEIGHT) : null,
    };
  };
  let acted = false;
  const act = () => {
    if (acted) return;
    acted = true;
    on.firstAct();
  };
  let pressed: PressPoint | null = null;
  let turnedFrom: OrbitAngles = orbit();
  const down = (event: PointerEvent) => {
    pressed = event.isPrimary && event.button === 0 ? pointAt(event).press : null;
    turnedFrom = orbit();
  };
  const turnedBy = (start: PressPoint, event: PointerEvent) =>
    !zoomed() && isDrag(start, { x: event.clientX, y: event.clientY }) && hasTurned(turnedFrom, orbit());
  const up = (event: PointerEvent) => {
    const start = pressed;
    pressed = null;
    if (!start) return;
    const { press, zone } = pointAt(event);
    if (!isTap({ start, end: press })) {
      if (turnedBy(start, event)) act();
      return;
    }
    act();
    if (isCabinPart(press.on)) {
      on.pressPart(press.on);
      return;
    }
    if (press.on && press.on !== 'screen') {
      on.pressDome(press.on);
      return;
    }
    if (zone?.kind === 'settings') {
      on.pressSettings();
      return;
    }
    if (zone?.kind === 'colour') {
      on.pickColour(zone.colour);
      return;
    }
    if (zone?.kind === 'item') {
      if (zone.href.startsWith('/')) on.navigate(zone.href);
      else window.open(zone.href, '_blank', 'noopener,noreferrer');
      return;
    }
    on.press(zone?.kind === 'tab' ? zone.tab : null);
  };
  const cancel = () => {
    pressed = null;
  };
  const move = (event: PointerEvent) => {
    if (pressed) {
      if (turnedBy(pressed, event)) act();
      return;
    }
    const { press, zone } = pointAt(event);
    on.hover(zone?.key ?? null);
    canvas.style.cursor =
      zone || (press.on && (press.on !== 'screen' || !zoomed())) ? 'pointer' : zoomed() ? 'auto' : 'grab';
  };
  const leave = () => on.hover(null);
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerleave', leave);
}

function frameLoop(
  renderer: THREE.WebGLRenderer,
  isLost: () => boolean,
  pixelRatios: number[],
  draw: (now: number) => void,
  on: { failed: () => void; passed: () => void },
  life: Life,
) {
  const gl = renderer.getContext();
  const pixel = new Uint8Array(4);
  let step = 0;
  let testing = true;
  let skip = TEST_WARM_FRAMES;
  let costs: number[] = [];
  let count = 0;
  const restart = () => {
    costs = [];
    skip = TEST_WARM_FRAMES;
  };
  const stepDown = () => {
    step++;
    renderer.setPixelRatio(pixelRatios[step]);
    restart();
  };
  const timed = (cost: number) => {
    if (skip > 0) {
      skip--;
      return true;
    }
    costs.push(cost);
    if (costs.length < (testing ? TEST_FRAMES : GOVERNOR_FRAMES)) return true;
    const typical = median(costs);
    costs = [];
    const last = step === pixelRatios.length - 1;
    if (typical > STEP_DOWN_MS && !last) {
      stepDown();
    } else if (testing && typical > FRAME_BUDGET_MS) {
      on.failed();
      return false;
    } else if (testing) {
      testing = false;
      on.passed();
    }
    return true;
  };

  let frame = 0;
  const tick = (now: number) => {
    const began = performance.now();
    draw(now);
    count++;
    if (!isLost() && (testing || count % GOVERNOR_EVERY === 0)) {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (!timed(performance.now() - began)) return;
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  life.add(() => cancelAnimationFrame(frame));
  return { restart };
}

function cabinProbe(parts: {
  renderer: THREE.WebGLRenderer;
  seat: ReturnType<typeof cabinCamera>;
  domes: Map<THREE.Object3D, DomeLight>;
  zones: () => Zone[];
  tab: () => HomeSectionId;
  light: () => CabinLight;
  ambient: () => AmbientColour['id'];
  settingsOpen: () => boolean;
  paintCost: () => number;
}): () => CabinProbe {
  const { renderer, seat, zones } = parts;
  const { view, target, controls, screenBox } = seat;
  const canvas = renderer.domElement;
  const toPage = (at: THREE.Vector3) => {
    const bounds = canvas.getBoundingClientRect();
    const seen = at.project(view);
    return { x: bounds.left + ((seen.x + 1) / 2) * bounds.width, y: bounds.top + ((1 - seen.y) / 2) * bounds.height };
  };
  const lensAt = (which: DomeLight) => {
    const box = new THREE.Box3();
    for (const [mesh, dome] of parts.domes) if (dome === which) box.expandByObject(mesh);
    return box.getCenter(new THREE.Vector3()).setY(box.min.y);
  };
  const lenses = { domeLeft: lensAt('domeLeft'), domeRight: lensAt('domeRight') };
  return () => ({
    gap: view.position.distanceTo(seat.camera.position),
    distance: view.position.distanceTo(target),
    azimuth: controls.getAzimuthalAngle(),
    polar: controls.getPolarAngle(),
    zoomed: seat.zoomed(),
    pixelRatio: renderer.getPixelRatio(),
    tab: parts.tab(),
    ...parts.light(),
    ambient: parts.ambient(),
    settingsOpen: parts.settingsOpen(),
    paintCost: parts.paintCost(),
    zones: zones().map((zone) => {
      const size = screenBox.getSize(new THREE.Vector3());
      const at = new THREE.Vector3(
        screenBox.min.x + (((zone.x0 + zone.x1) / 2) / SCREEN_WIDTH) * size.x,
        screenBox.max.y - (((zone.y0 + zone.y1) / 2) / SCREEN_HEIGHT) * size.y,
        (screenBox.min.z + screenBox.max.z) / 2,
      );
      return { key: zone.key, ...toPage(at) };
    }),
    lenses: { domeLeft: toPage(lenses.domeLeft.clone()), domeRight: toPage(lenses.domeRight.clone()) },
  });
}

export function mountCabin(container: HTMLElement, events: CabinEvents, from: CabinStart): Cabin {
  let disposed = false;
  let stop = () => {};
  let zoomOut = () => {};
  let light: CabinLight = { lighting: from.lighting, domeLeft: false, domeRight: false };
  let language = from.language;
  let tab: HomeSectionId = from.tab ?? 'about';
  let ambient = from.ambient;
  let settingsOpen = false;
  let partsDown = PARTS_AT_REST;
  let ready = false;
  let zoomAsked = from.tab !== null;
  const show = { light: () => {}, language: () => {}, tab: () => {}, ambient: () => {}, view: () => {} };
  const ask = (next: CabinLight) => {
    if (next.lighting === light.lighting && DOME_LIGHTS.every((dome) => next[dome] === light[dome])) return;
    light = next;
    show.light();
    if (next.lighting === 'day' && settingsOpen) {
      settingsOpen = false;
      show.view();
    }
  };
  const pressPart = (part: CabinPart) => {
    partsDown = partsAfterPress(partsDown, part);
    if (ready) events.onParts(partsDown);
  };
  let probe: (() => CabinProbe) | undefined;

  const shutDown = (report?: () => void) => {
    if (disposed) return;
    disposed = true;
    stop();
    report?.();
  };
  const fail = (error: unknown) => shutDown(() => events.onError(error));

  try {
    start();
  } catch (error) {
    fail(error);
  }

  function start() {
    if (!THREE.ShaderChunk.lights_fragment_maps.includes(ENVIRONMENT_DIFFUSE)) {
      throw new Error('three.js no longer has the environment diffuse line the Cabin removes.');
    }
    if (!THREE.ShaderChunk.lights_fragment_maps.includes(LIGHTMAP_LIGHT)) {
      throw new Error('three.js no longer has the lightmap line the Cabin decodes.');
    }
    if (!THREE.ShaderLib.standard.fragmentShader.includes(MAP_LINE)) {
      throw new Error('three.js no longer has the colour map line the Cabin projects.');
    }
    if (!THREE.ShaderLib.standard.vertexShader.includes(BEGIN_VERTEX_LINE)) {
      throw new Error('three.js no longer has the vertex line the Cabin projects from.');
    }
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const canvas = renderer.domElement;
    const isLost = () => renderer.getContext().isContextLost();
    const cleanups: (() => void)[] = [
      () => {
        renderer.dispose();
        canvas.remove();
      },
    ];
    stop = () => {
      if (!isLost()) renderer.forceContextLoss();
      for (const cleanup of cleanups.reverse()) cleanup();
      cleanups.length = 0;
    };
    const life: Life = {
      get disposed() {
        return disposed;
      },
      add: (cleanup) => cleanups.push(cleanup),
    };
    const pixelRatios = PIXEL_RATIOS.filter((ratio) => ratio <= Math.max(1, window.devicePixelRatio));
    renderer.setPixelRatio(pixelRatios[0]);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.autoClear = false;
    canvas.style.display = 'block';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute(
      'aria-label',
      'The view from the passenger seat of a driverless car driving down a street, a screen hanging in front of its dashboard.',
    );
    container.appendChild(canvas);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const captureRoom = () => {
      const room = new RoomEnvironment();
      const captured = pmrem.fromScene(room, 0.04);
      room.dispose();
      return captured;
    };
    let roomLight = captureRoom();
    life.add(() => {
      roomLight.dispose();
      pmrem.dispose();
    });
    const street = buildStreet();
    life.add(() => disposeTree(street.scene));
    street.scene.environment = roomLight.texture;

    let running: { lights: ReturnType<typeof cabinLighting>; frames: ReturnType<typeof frameLoop> } | null = null;
    const lost = () => {
      if (disposed) return;
      roomLight.dispose();
      running?.lights.lost();
      events.onContextLost();
    };
    const restored = () => {
      if (disposed) return;
      roomLight = captureRoom();
      street.scene.environment = roomLight.texture;
      running?.lights.restored();
      running?.frames.restart();
      events.onContextRestored();
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    life.add(() => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
    });

    const cabinScene = new THREE.Scene();
    life.add(() => disposeTree(cabinScene));

    const downloads = new THREE.LoadingManager();
    life.add(() => downloads.abort());
    const draco = new DRACOLoader(downloads).setDecoderPath(DRACO_GLTF_CONFIG);
    life.add(() => draco.dispose());

    const textures = textureLoader(renderer, life);
    const firstLightmaps = lightmapLoader(textures.load);
    const askedLightmaps = lightmapLoader(textures.loadLimited);
    const first = light;
    Promise.all([
      new GLTFLoader(downloads).setDRACOLoader(draco).loadAsync(ASSETS + manifest.geometry),
      firstLightmaps.lightmap(first.lighting).then(
        (loaded) => ({ loaded }),
        (error: unknown) => ({ error }),
      ),
      firstLightmaps.kept(layersFor(first)),
    ])
      .then(([gltf, own, layers]) => {
        if (disposed) {
          disposeTree(gltf.scene);
          return;
        }
        if ('error' in own) {
          throw new Error(`The Cabin could not load its ${first.lighting} lightmap.`, { cause: own.error });
        }
        run(gltf.scene, lightToDraw(first, { light: first, own: own.loaded, layers: {} }, layers));
      })
      .catch(fail);

    function run(cabin: THREE.Object3D, firstDrawing: LightDrawing<LoadedLightmap>) {
      let drawing = firstDrawing;
      let hover: string | null = null;
      let paintCost = 0;
      const screen = cabinScreen(
        renderer,
        from.fontFamily,
        () => ({
          tab,
          language,
          lighting: drawing.light.lighting,
          hover,
          settings: { open: settingsOpen, current: ambient.id },
        }),
        life,
        process.env.NODE_ENV !== 'production' ? (ms) => (paintCost = ms) : undefined,
      );

      const dressed = dressCabin(cabin, screen.texture);
      const lights = cabinLighting(dressed.lit, cabinScene, street, pmrem, ambient.hex, isLost, life, (which) => {
        screen.paint();
        if (ready) events.onLit(which);
      });
      cabinScene.add(cabin);
      surfaceTiles(dressed.lit, lights.shade, textures.load, life);
      lights.light(firstDrawing);
      show.light = () => {
        const asked = light;
        askedLightmaps.kept([asked.lighting, ...layersFor(asked)]).then((loaded) => {
          if (disposed || light !== asked) return;
          drawing = lightToDraw(asked, drawing, loaded);
          light = drawing.light;
          lights.light(drawing);
        });
      };
      show.light();
      show.language = screen.paint;
      show.ambient = () => {
        lights.setAmbient(ambient.hex);
        screen.paint();
      };

      let reported: CabinView | null = null;
      const report = (zoomed: boolean) => {
        if (reported?.zoomed === zoomed && reported.tab === tab && reported.settings === settingsOpen) return;
        reported = { zoomed, tab, settings: settingsOpen };
        events.onView(reported);
      };
      const seat = cabinCamera(dressed.screen, renderer, container, life, report);
      zoomOut = () => seat.setZoomed(false);
      show.tab = () => {
        screen.paint();
        if (!ready) {
          zoomAsked = true;
          return;
        }
        seat.setZoomed(true);
        report(seat.zoomed());
      };
      show.view = () => {
        screen.paint();
        if (ready) report(seat.zoomed());
      };

      cabinInput(
        canvas,
        seat.view,
        dressed.screen,
        dressed.domes,
        dressed.parts,
        screen.zones,
        seat.zoomed,
        () => ({ azimuth: seat.controls.getAzimuthalAngle(), polar: seat.controls.getPolarAngle() }),
        {
          zoomOut,
          hover: (key) => {
            if (hover === key) return;
            hover = key;
            screen.paint();
          },
          navigate: events.onNavigate,
          press: (pressed) => {
            if (pressed) {
              tab = pressed;
              settingsOpen = false;
            }
            show.tab();
          },
          pressSettings: () => {
            settingsOpen = !settingsOpen;
            show.tab();
          },
          pickColour: (id) => events.onAmbientPick(ambientFor(id)),
          pressDome: (dome) => ask({ ...light, [dome]: !drawing.light[dome] }),
          pressPart,
          firstAct: events.onFirstAct,
        },
        life,
      );

      let last = performance.now();
      const frames = frameLoop(
        renderer,
        isLost,
        pixelRatios,
        (now) => {
          const elapsed = Math.min(0.05, (now - last) / 1000);
          last = now;
          street.advance(speedAt(now) * elapsed);
          dressed.parts.advance(partsDown, elapsed);
          seat.place(now);
          const eye = seat.view.position;
          for (const { part, box } of dressed.seatBacks) part.visible = !isNear(box, eye, SEAT_BACK_NEAR);
          street.sky.position.copy(eye);

          renderer.clear();
          renderer.render(street.scene, seat.view);
          renderer.render(cabinScene, seat.view);
        },
        {
          failed: () => shutDown(() => events.onFrameTestFailed()),
          passed: () => {
            ready = true;
            events.onReady(drawing.light);
            events.onParts(partsDown);
            if (zoomAsked) show.tab();
          },
        },
        life,
      );
      running = { lights, frames };

      if (process.env.NODE_ENV !== 'production') {
        probe = cabinProbe({
          renderer,
          seat,
          domes: dressed.domes,
          zones: screen.zones,
          tab: () => tab,
          light: () => drawing.light,
          ambient: () => ambient.id,
          settingsOpen: () => settingsOpen,
          paintCost: () => paintCost,
        });
      }
    }
  }

  const cabin: Cabin = {
    zoomOut: () => zoomOut(),
    showTab: (next) => {
      tab = next;
      settingsOpen = false;
      zoomAsked = true;
      show.tab();
    },
    setLighting: (lighting) => ask({ ...light, lighting }),
    setDomeLights: (on) => ask({ ...light, ...on }),
    setAmbientColour: (next) => {
      if (next.id === ambient.id) return;
      ambient = next;
      show.ambient();
    },
    pressPart,
    setLanguage: (next) => {
      language = next;
      show.language();
    },
    dispose: () => shutDown(),
  };
  if (process.env.NODE_ENV !== 'production') {
    cabin.probe = () =>
      probe?.() ?? {
        gap: 0,
        distance: 0,
        azimuth: 0,
        polar: 0,
        zoomed: false,
        pixelRatio: 0,
        tab,
        ...light,
        ambient: ambient.id,
        settingsOpen,
        paintCost: 0,
        zones: [],
        lenses: null,
      };
  }
  return cabin;
}
