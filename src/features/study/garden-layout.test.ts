import assert from "node:assert/strict";
import { test } from "node:test";
import type { GardenPosition } from "../../types/index.ts";
import {
  CHRISTMAS_TREE_SPOTS,
  MIN_TREE_DISTANCE,
  getChristmasTreePosition,
  distanceToPath,
  getDoorToPondPath,
  resolveTreePositions,
} from "./garden-layout.ts";

function tree(date: string, position: GardenPosition) {
  return { date, gardenPosition: position };
}

function minPairDistance(points: [number, number][]): number {
  let min = Infinity;
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      min = Math.min(min, Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]));
    }
  }
  return min;
}

test("resolveTreePositions spaces 30 trees without overlapping", () => {
  const input = Array.from({ length: 30 }, (_, i) =>
    tree(`2026-01-${String(i + 1).padStart(2, "0")}`, { x: 0, z: 0, plotIndex: i }),
  );
  const positions = resolveTreePositions(input);
  const points = positions.map((p): [number, number] => [p.x, p.z]);
  assert.equal(points.length, 30);
  assert.ok(minPairDistance(points) >= MIN_TREE_DISTANCE, `min distance ${minPairDistance(points)}`);
  for (const [x, z] of points) assert.ok(Math.hypot(x, z) >= 2.2, "tree should stay outside house area");
});

test("resolveTreePositions repairs legacy trees piled at the same spot", () => {
  const input = [
    tree("2026-12-23", { x: 2.9, z: 0, plotIndex: 0 }),
    tree("2026-12-24", { x: 2.9, z: 0, plotIndex: 0 }),
  ];
  const positions = resolveTreePositions(input);
  assert.ok(Math.hypot(positions[0].x - positions[1].x, positions[0].z - positions[1].z) >= MIN_TREE_DISTANCE);
});

test("getChristmasTreePosition uses preferred spot when garden is empty", () => {
  assert.deepEqual(getChristmasTreePosition([]), CHRISTMAS_TREE_SPOTS[0]);
});

test("getChristmasTreePosition moves to a free spot next to the house when preferred spot is occupied", () => {
  const occupied = [
    tree("2026-12-24", { x: CHRISTMAS_TREE_SPOTS[0][0], z: CHRISTMAS_TREE_SPOTS[0][1], plotIndex: 0 }),
    tree("2026-12-25", { x: CHRISTMAS_TREE_SPOTS[1][0], z: CHRISTMAS_TREE_SPOTS[1][1], plotIndex: 1 }),
  ];
  const spot = getChristmasTreePosition(occupied);
  assert.ok(spot, "should find a free spot");
  assert.notDeepEqual(spot, CHRISTMAS_TREE_SPOTS[0]);
  assert.ok(Math.hypot(spot[0], spot[1]) < 3, "spot stays next to the house");
  for (const t of occupied) {
    assert.ok(
      Math.hypot(spot[0] - t.gardenPosition.x, spot[1] - t.gardenPosition.z) >= 1.15,
      "spot clears study trees",
    );
  }
});

test("getDoorToPondPath curves from the house door to the pond rim around the bridge", () => {
  for (const radius of [7.5, 10, 15, 22]) {
    const { points, pondX, pondZ, pondRadius } = getDoorToPondPath(radius);
    assert.deepEqual(points[0], [0, 0.585]);
    const rimDistance = Math.hypot(
      points[points.length - 1][0] - pondX,
      points[points.length - 1][1] - pondZ,
    );
    assert.ok(Math.abs(rimDistance - (pondRadius + 0.16)) < 1e-6);

    const bridgeX = pondX * 0.58;
    const bridgeZ = pondZ * 0.58;
    const axisX = Math.cos(-0.65) * 0.55;
    const axisZ = -Math.sin(-0.65) * 0.55;
    const bridgeEnds: [number, number][] = [
      [bridgeX - axisX, bridgeZ - axisZ],
      [bridgeX + axisX, bridgeZ + axisZ],
    ];
    const clearance = Math.min(
      distanceToPath(bridgeEnds[0][0], bridgeEnds[0][1], points),
      distanceToPath(bridgeX, bridgeZ, points),
      distanceToPath(bridgeEnds[1][0], bridgeEnds[1][1], points),
    );
    assert.ok(clearance >= 1, `bridge clearance ${clearance} at radius ${radius}`);
  }
});
