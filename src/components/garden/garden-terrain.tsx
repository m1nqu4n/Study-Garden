"use client";

import * as React from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Season } from "@/types";
import type { SeasonPalette } from "./palette";
import { distanceToPath, getDoorToPondPath } from "@/features/study/garden-layout";
import { SHARED, clayMaterial, seededRandom } from "./assets";

const DUMMY = new THREE.Object3D();

export function GardenTerrain({
  radius,
  season,
  palette,
  reducedQuality,
}: {
  radius: number;
  season: Season;
  palette: SeasonPalette;
  reducedQuality: boolean;
}) {
  const { invalidate } = useThree();
  const grassRef = React.useRef<THREE.InstancedMesh>(null);
  const stemRef = React.useRef<THREE.InstancedMesh>(null);
  const blossomRef = React.useRef<THREE.InstancedMesh>(null);

  const placements = React.useMemo(() => {
    const rand = seededRandom(`terrain-${season}`);
    const { points, pondX, pondZ } = getDoorToPondPath(radius);
    const grass: { pos: [number, number, number]; scale: number; rot: number; color: string }[] = [];
    const flowers: { pos: [number, number, number]; scale: number; color: string }[] = [];
    const grassCount = reducedQuality ? 70 : 150;
    const flowerCount = season === "winter" ? (reducedQuality ? 24 : 40) : reducedQuality ? 32 : 64;

    for (let i = 0; i < grassCount; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * (radius - 0.65);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (Math.hypot(x, z) < 1.7) continue;
      if (Math.hypot(x - pondX, z - pondZ) < 1.55) continue;
      if (distanceToPath(x, z, points) < 0.45) continue;
      grass.push({
        pos: [x, 0.14, z],
        scale: 0.65 + rand() * 0.8,
        rot: rand() * Math.PI,
        color: palette.grass[Math.floor(rand() * palette.grass.length)],
      });
    }

    for (let i = 0; i < flowerCount; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * (radius - 0.8);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (Math.hypot(x, z) < 1.8) continue;
      if (Math.hypot(x - pondX, z - pondZ) < 1.6) continue;
      if (distanceToPath(x, z, points) < 0.45) continue;
      flowers.push({
        pos: [x, 0, z],
        scale: 0.7 + rand() * 0.7,
        color: palette.flowers[Math.floor(rand() * palette.flowers.length)],
      });
    }
    return { grass, flowers };
  }, [radius, season, palette, reducedQuality]);

  React.useLayoutEffect(() => {
    const grassMesh = grassRef.current;
    const stemMesh = stemRef.current;
    const blossomMesh = blossomRef.current;
    if (!grassMesh || !stemMesh || !blossomMesh) return;

    placements.grass.forEach((g, i) => {
      DUMMY.position.set(...g.pos);
      DUMMY.rotation.set(0, g.rot, 0);
      DUMMY.scale.set(g.scale, g.scale, g.scale);
      DUMMY.updateMatrix();
      grassMesh.setMatrixAt(i, DUMMY.matrix);
      grassMesh.setColorAt(i, new THREE.Color(g.color));
    });
    grassMesh.count = placements.grass.length;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;

    placements.flowers.forEach((f, i) => {
      DUMMY.position.set(f.pos[0], 0.26 * f.scale, f.pos[2]);
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.scale.set(f.scale, f.scale, f.scale);
      DUMMY.updateMatrix();
      stemMesh.setMatrixAt(i, DUMMY.matrix);

      DUMMY.position.set(f.pos[0], 0.41 * f.scale, f.pos[2]);
      DUMMY.scale.set(f.scale, f.scale * 0.7, f.scale);
      DUMMY.updateMatrix();
      blossomMesh.setMatrixAt(i, DUMMY.matrix);
      blossomMesh.setColorAt(i, new THREE.Color(f.color));
    });
    stemMesh.count = placements.flowers.length;
    blossomMesh.count = placements.flowers.length;
    stemMesh.instanceMatrix.needsUpdate = true;
    blossomMesh.instanceMatrix.needsUpdate = true;
    if (blossomMesh.instanceColor) blossomMesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [placements, invalidate]);

  return (
    <group>
      <mesh position={[0, -0.42, 0]} receiveShadow={!reducedQuality}>
        <cylinderGeometry args={[radius * 0.97, radius * 0.84, 0.85, 48]} />
        <primitive object={clayMaterial(palette.soil)} attach="material" />
      </mesh>
      <mesh position={[0, 0.02, 0]} receiveShadow={!reducedQuality}>
        <cylinderGeometry args={[radius, radius * 0.97, 0.22, 48]} />
        <primitive object={clayMaterial(palette.ground)} attach="material" />
      </mesh>
      <mesh position={[0, -0.095, 0]}>
        <cylinderGeometry args={[radius * 0.99, radius * 0.99, 0.08, 48]} />
        <primitive object={clayMaterial(palette.groundEdge)} attach="material" />
      </mesh>

      <instancedMesh
        ref={grassRef}
        args={[SHARED.grass, clayMaterial("#ffffff"), Math.max(1, placements.grass.length)]}
      />
      <instancedMesh
        ref={stemRef}
        args={[SHARED.stem, clayMaterial("#82a976"), Math.max(1, placements.flowers.length)]}
      />
      <instancedMesh
        ref={blossomRef}
        args={[SHARED.blossom, clayMaterial("#ffffff"), Math.max(1, placements.flowers.length)]}
      />
    </group>
  );
}
