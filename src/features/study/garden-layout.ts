import type { GardenPosition } from "../../types";

export const MIN_TREE_DISTANCE = 2.8;
const CHRISTMAS_CLEARANCE = 1.15;

const HOUSE_CLEARANCE = 2.2;
const POND_CENTER: [number, number] = [-3.15, 2.1];
const POND_CLEARANCE = 1.75;
const LANTERNS: [number, number][] = [
  [1.65, 1.25],
  [-1.5, -1.55],
];
const LANTERN_CLEARANCE = 1.0;

export const CHRISTMAS_TREE_SPOTS: [number, number][] = [
  [-1.65, 0.7],
  [1.55, -1.1],
  [-0.3, -1.9],
  [1.9, 0.1],
  [-2.05, -0.4],
  [0.3, 2.0],
  [-1.0, 2.0],
  [2.1, -1.5],
];

function isFree(point: [number, number], occupied: [number, number][], minDistance: number): boolean {
  return occupied.every(([x, z]) => Math.hypot(point[0] - x, point[1] - z) >= minDistance);
}

function clearsProps(point: [number, number], forChristmas: boolean): boolean {
  const [x, z] = point;
  if (Math.hypot(x, z) < (forChristmas ? 1.6 : HOUSE_CLEARANCE)) return false;
  if (Math.hypot(x - POND_CENTER[0], z - POND_CENTER[1]) < (forChristmas ? 1.6 : POND_CLEARANCE)) return false;
  return LANTERNS.every(
    ([lx, lz]) => Math.hypot(x - lx, z - lz) >= (forChristmas ? 0.95 : LANTERN_CLEARANCE),
  );
}

const DOOR_Z = 0.585;
const POND_RIM_ANGLE = (20 * Math.PI) / 180;
const PATH_CURVE = 2;

export function getDoorToPondPath(radius: number) {
  const pondX = -radius * 0.42;
  const pondZ = radius * 0.28;
  const pondRadius = Math.min(1.35, radius * 0.2);
  const rim = pondRadius + 0.16;
  const start: [number, number] = [0, DOOR_Z];
  const end: [number, number] = [
    pondX + rim * Math.cos(POND_RIM_ANGLE),
    pondZ + rim * Math.sin(POND_RIM_ANGLE),
  ];
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const length = Math.hypot(dx, dz);
  const control: [number, number] = [
    (start[0] + end[0]) / 2 + (dz / length) * PATH_CURVE,
    (start[1] + end[1]) / 2 - (dx / length) * PATH_CURVE,
  ];
  const steps = 24;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const inv = 1 - t;
    return [
      inv * inv * start[0] + 2 * inv * t * control[0] + t * t * end[0],
      inv * inv * start[1] + 2 * inv * t * control[1] + t * t * end[1],
    ] as [number, number];
  });
  return { points, pondX, pondZ, pondRadius };
}

export function distanceToPath(x: number, z: number, points: [number, number][]): number {
  let min = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [px, pz] = points[i - 1];
    const dx = points[i][0] - px;
    const dz = points[i][1] - pz;
    const t = Math.max(0, Math.min(1, ((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz)));
    min = Math.min(min, Math.hypot(x - (px + dx * t), z - (pz + dz * t)));
  }
  return min;
}

export function getTreePosition(plotIndex: number): GardenPosition {
  const angle = plotIndex * 2.399963229728653;
  const radius = 3.3 + 1.8 * Math.sqrt(plotIndex);
  return {
    x: Number((Math.cos(angle) * radius).toFixed(3)),
    z: Number((Math.sin(angle) * radius).toFixed(3)),
    plotIndex,
  };
}

function nextFreeSlot(startSlot: number, occupied: [number, number][]): GardenPosition {
  let slot = startSlot;
  while (true) {
    const candidate = getTreePosition(slot);
    if (clearsProps([candidate.x, candidate.z], false) && isFree([candidate.x, candidate.z], occupied, MIN_TREE_DISTANCE)) {
      return candidate;
    }
    slot += 1;
  }
}

export function resolveTreePositions(trees: { gardenPosition: GardenPosition }[]): GardenPosition[] {
  const accepted: [number, number][] = [];
  let slot = 0;
  return trees.map((tree) => {
    const existing: [number, number] = [tree.gardenPosition.x, tree.gardenPosition.z];
    if (clearsProps(existing, false) && isFree(existing, accepted, MIN_TREE_DISTANCE)) {
      accepted.push(existing);
      return { ...tree.gardenPosition };
    }
    const assigned = nextFreeSlot(slot, accepted);
    accepted.push([assigned.x, assigned.z]);
    slot = assigned.plotIndex + 1;
    return assigned;
  });
}

export function getChristmasTreePosition(trees: { gardenPosition: GardenPosition }[]): [number, number] | null {
  const occupied = trees.map((t): [number, number] => [t.gardenPosition.x, t.gardenPosition.z]);
  return CHRISTMAS_TREE_SPOTS.find(
    (spot) => clearsProps(spot, true) && isFree(spot, occupied, CHRISTMAS_CLEARANCE),
  ) ?? null;
}
