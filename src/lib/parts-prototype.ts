// PROTOTYPE (#39, #41): three ways to work the windows and sun visors without a pointer. Throwaway.
import * as THREE from 'three';
import { partsStore, stopsStore, togglePart, type CabinPart, type PartKind } from './parts-prototype-store';

const TRAVEL_MS: Record<PartKind, number> = { window: 1500, visor: 450 };
const kindOf = (part: CabinPart): PartKind => (part.startsWith('window') ? 'window' : 'visor');

function take(mesh: THREE.Mesh, inside: (at: THREE.Vector3) => boolean, cut: boolean) {
  const source = mesh.geometry;
  const index = source.index!;
  const at = new THREE.Vector3();
  const taken: number[] = [];
  const left: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const all = corners.every((corner) => inside(at.fromBufferAttribute(source.attributes.position, corner)));
    (all ? taken : left).push(...corners);
  }
  if (!taken.length) throw new Error(`Prototype: nothing to take from ${mesh.name}.`);
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(taken);
  if (cut) source.setIndex(left);
  // The bounds must come from the taken corners only, not the shared vertices.
  const box = new THREE.Box3();
  for (const corner of taken) box.expandByPoint(at.fromBufferAttribute(source.attributes.position, corner));
  geometry.boundingBox = box;
  geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  return new THREE.Mesh(geometry, mesh.material);
}

// The visor's top was baked against the headliner, so it is black. Stand-in: light it as its underside.
function borrowLight(flap: THREE.Mesh) {
  const { position, normal, uv1 } = flap.geometry.attributes;
  const used = [...new Set(flap.geometry.index!.array)];
  const under = used.filter((corner) => normal.getY(corner) < -0.8);
  const lit = uv1.clone();
  for (const corner of used) {
    if (normal.getY(corner) < -0.8) continue;
    const near = under.reduce((best, other) =>
      Math.abs(position.getX(other) - position.getX(corner)) < Math.abs(position.getX(best) - position.getX(corner)) ? other : best,
    );
    lit.setXY(corner, uv1.getX(near), uv1.getY(near));
  }
  flap.geometry.setAttribute('uv1', lit);
}

export function movingParts(cabin: THREE.Object3D) {
  cabin.updateMatrixWorld(true);
  const glass = cabin.getObjectByName('Glass') as THREE.Mesh;
  let grey: THREE.Mesh | null = null;
  const solid: THREE.Mesh[] = [];
  cabin.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || mesh.name === 'Glass') return;
    solid.push(mesh);
    if ((mesh.material as THREE.Material).name === 'lightGrey') grey = mesh;
  });
  if (!grey) throw new Error('Prototype: no lightGrey mesh.');

  const pressable = new Map<THREE.Object3D, CabinPart>();
  const openings = new Set<THREE.Object3D>();
  const place: Record<CabinPart, (open: number) => void> = {} as never;
  const unseen = (mesh: THREE.Mesh, part: CabinPart) => {
    mesh.visible = false;
    cabin.add(mesh);
    pressable.set(mesh, part);
  };

  for (const side of [-1, 1] as const) {
    const window: CabinPart = side < 0 ? 'windowLeft' : 'windowRight';
    const visor: CabinPart = side < 0 ? 'visorLeft' : 'visorRight';

    const pane = take(glass, (at) => at.x * side > 0, false);
    cabin.add(pane);
    const opening = pane.clone();
    unseen(opening, window);
    openings.add(opening);
    place[window] = (open) => {
      const down = stopsStore.get().window * open;
      pane.position.set(side * down * 0.2, -down, 0);
    };
    const button = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.012));
    button.position.set(side * 0.0185, 0.656, -0.942);
    unseen(button, window);

    const flap = take(
      grey,
      (at) => at.x * side > 0.085 && at.x * side < 0.515 && at.y > 1.3 && at.y < 1.39 && at.z > -0.785 && at.z < -0.595,
      true,
    );
    borrowLight(flap);
    const hinge = new THREE.Group();
    hinge.position.set(0, 1.371, -0.771);
    flap.position.copy(hinge.position).negate();
    hinge.add(flap);
    cabin.add(hinge);
    pressable.set(flap, visor);
    place[visor] = (open) => {
      hinge.rotation.x = THREE.MathUtils.degToRad(stopsStore.get().visor) * open;
    };
  }
  glass.removeFromParent();

  const at: Record<CabinPart, number> = { windowLeft: 0, windowRight: 0, visorLeft: 0, visorRight: 0 };
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const advance = (seconds: number) => {
    const open = partsStore.get();
    for (const part of Object.keys(at) as CabinPart[]) {
      const goal = open[part] ? 1 : 0;
      const step = still.matches ? 1 : (seconds * 1000) / TRAVEL_MS[kindOf(part)];
      at[part] += THREE.MathUtils.clamp(goal - at[part], -step, step);
      place[part](THREE.MathUtils.smoothstep(at[part], 0, 1));
    }
  };
  const covered = (ray: THREE.Raycaster, hit: THREE.Intersection) =>
    openings.has(hit.object) &&
    ray
      .intersectObjects(
        solid.filter((mesh) => mesh.visible && mesh.parent?.visible !== false),
        false,
      )
      .some(({ distance }) => distance < hit.distance - 0.01);
  return { pressable, covered, advance, press: togglePart };
}
