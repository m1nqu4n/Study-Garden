"use client";

import * as React from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { DailyTree, GrowthStage, Season } from "@/types";
import { SPECIES_COLORS, seasonalLeafColor } from "./palette";
import { SHARED, clayMaterial, seededRandom } from "./assets";

const STAGE_CONFIG: Record<
  GrowthStage,
  { trunk: number; radius: number; branches: number; leaves: number; spread: number; crown: number; size: number }
> = {
  1: { trunk: 0.36, radius: 0.045, branches: 0, leaves: 2, spread: 0.16, crown: 0.26, size: 0.17 },
  2: { trunk: 0.78, radius: 0.075, branches: 2, leaves: 4, spread: 0.34, crown: 0.52, size: 0.24 },
  3: { trunk: 1.18, radius: 0.11, branches: 3, leaves: 7, spread: 0.5, crown: 0.84, size: 0.31 },
  4: { trunk: 1.58, radius: 0.145, branches: 4, leaves: 10, spread: 0.68, crown: 1.16, size: 0.37 },
  5: { trunk: 2.0, radius: 0.18, branches: 5, leaves: 14, spread: 0.86, crown: 1.48, size: 0.42 },
};

const UP = new THREE.Vector3(0, 1, 0);
const DUMMY = new THREE.Object3D();

interface TreeModelProps {
  tree: DailyTree;
  season: Season;
  selected: boolean;
  reducedQuality: boolean;
  onSelect: (tree: DailyTree) => void;
}

export function TreeModel({ tree, season, selected, reducedQuality, onSelect }: TreeModelProps) {
  const { invalidate } = useThree();
  const groupRef = React.useRef<THREE.Group>(null);
  const leafRef = React.useRef<THREE.InstancedMesh>(null);
  const accentRef = React.useRef<THREE.InstancedMesh>(null);
  const popStart = React.useRef<number | null>(null);
  const config = STAGE_CONFIG[tree.growthStage];
  const random = React.useMemo(() => seededRandom(tree.id), [tree.id]);
  const species = SPECIES_COLORS[tree.species];
  const leafColor = seasonalLeafColor(tree.species, season);
  const accentColor = season === "winter" ? "#f5f8f7" : species.accent;
  const outlineRadius = Math.max(0.34, Math.min(0.55, config.spread * 0.5 + 0.22));

  const branches = React.useMemo(() => {
    const out: { pos: [number, number, number]; quat: THREE.Quaternion; len: number; rad: number }[] = [];
    for (let i = 0; i < config.branches; i++) {
      const angle = (i / Math.max(1, config.branches)) * Math.PI * 2 + random() * 0.5;
      const tilt = 0.55 + random() * 0.35;
      const dir = new THREE.Vector3(Math.cos(angle) * Math.sin(tilt), Math.cos(tilt), Math.sin(angle) * Math.sin(tilt)).normalize();
      const len = config.spread * (0.75 + random() * 0.4);
      const startY = config.trunk * (0.52 + (i / Math.max(1, config.branches)) * 0.3);
      const start = new THREE.Vector3(0, startY, 0);
      const mid = start.clone().addScaledVector(dir, len / 2);
      const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir);
      out.push({ pos: [mid.x, mid.y, mid.z], quat, len, rad: config.radius * 0.42 });
    }
    return out;
  }, [config, random]);

  const clusters = React.useMemo(() => {
    const out: { pos: [number, number, number]; scale: [number, number, number]; color: string }[] = [];
    const centerY = config.trunk + config.crown * 0.35;
    for (let i = 0; i < config.leaves; i++) {
      const t = (i + 0.5) / config.leaves;
      const angle = i * 2.39996 + random() * 0.35;
      const radius = config.spread * Math.sqrt(t) * (0.55 + random() * 0.45);
      const y = centerY + (random() - 0.35) * config.crown * 0.85;
      const size = config.size * (0.75 + random() * 0.45);
      const color = i % 3 === 0 ? accentColor : leafColor;
      if (tree.species === "willow") {
        out.push({
          pos: [Math.cos(angle) * radius, y - config.crown * 0.3, Math.sin(angle) * radius],
          scale: [size * 0.42, size * 1.55, size * 0.42],
          color,
        });
      } else {
        out.push({
          pos: [Math.cos(angle) * radius, y, Math.sin(angle) * radius],
          scale: [size, size * (0.82 + random() * 0.25), size],
          color,
        });
      }
    }
    return out;
  }, [config, random, tree.species, leafColor, accentColor]);

  React.useLayoutEffect(() => {
    const mesh = leafRef.current;
    if (!mesh || tree.species === "pine") return;
    clusters.forEach((c, i) => {
      DUMMY.position.set(...c.pos);
      DUMMY.scale.set(...c.scale);
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.updateMatrix();
      mesh.setMatrixAt(i, DUMMY.matrix);
      mesh.setColorAt(i, new THREE.Color(c.color));
    });
    mesh.count = clusters.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [clusters, tree.species, invalidate]);

  const accents = React.useMemo(() => {
    if (tree.growthStage < 4 || tree.species === "pine") return [];
    const out: [number, number, number][] = [];
    for (let i = 0; i < (tree.growthStage === 5 ? 7 : 4); i++) {
      const angle = random() * Math.PI * 2;
      const radius = config.spread * (0.4 + random() * 0.55);
      out.push([
        Math.cos(angle) * radius,
        config.trunk + config.crown * (0.2 + random() * 0.55),
        Math.sin(angle) * radius,
      ]);
    }
    return out;
  }, [tree.growthStage, tree.species, config, random]);

  React.useLayoutEffect(() => {
    const mesh = accentRef.current;
    if (!mesh) return;
    accents.forEach((pos, i) => {
      DUMMY.position.set(...pos);
      DUMMY.scale.setScalar(tree.species === "oak" ? 0.75 : 1);
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.updateMatrix();
      mesh.setMatrixAt(i, DUMMY.matrix);
    });
    mesh.count = accents.length;
    mesh.instanceMatrix.needsUpdate = true;
    invalidate();
  }, [accents, tree.species, invalidate]);

  React.useEffect(() => {
    popStart.current = performance.now();
    invalidate();
  }, [tree.growthStage, invalidate]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group || popStart.current === null) return;
    const t = Math.min(1, (performance.now() - popStart.current) / 480);
    const eased = 1 - Math.pow(1 - t, 3);
    const target = (selected ? 1.07 : 1) * (0.7 + 0.3 * eased);
    group.scale.setScalar(target);
    if (t < 1) invalidate();
    else popStart.current = null;
  });

  const trunkMat = clayMaterial(species.trunk);
  const leafMat = clayMaterial("#ffffff");
  const accentMat = clayMaterial(
    season === "winter" ? "#f7faf8" : tree.species === "cherry" ? "#f8d8e1" : tree.species === "maple" ? "#f0c07e" : "#e9c98d",
  );

  return (
    <group
      position={[tree.gardenPosition.x, 0, tree.gardenPosition.z]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(tree);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
      }}
    >
      <mesh
        geometry={SHARED.ring}
        material={clayMaterial("#ffffff", 0.75)}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.155, 0]}
        scale={outlineRadius}
      />

      <group ref={groupRef}>
        <mesh
          geometry={SHARED.trunk}
          material={trunkMat}
          position={[0, config.trunk / 2, 0]}
          scale={[config.radius, config.trunk, config.radius]}
          castShadow={!reducedQuality}
        />
        {branches.map((b, i) => (
          <mesh
            key={i}
            geometry={SHARED.trunk}
            material={trunkMat}
            position={b.pos}
            quaternion={b.quat}
            scale={[b.rad, b.len, b.rad]}
          />
        ))}

        {tree.species === "pine" ? (
          Array.from({ length: tree.growthStage + 1 }, (_, i) => {
            const tier = i / (tree.growthStage + 1);
            const y = config.trunk * 0.42 + tier * (config.trunk + config.crown * 0.75);
            const radius = (config.spread + config.size * 0.6) * (1 - tier * 0.62);
            return (
              <mesh
                key={`pine-${i}`}
                geometry={SHARED.cone}
                material={clayMaterial(i % 2 === 0 ? leafColor : accentColor)}
                position={[0, y + 0.25, 0]}
                scale={[radius, 0.62 + config.crown * 0.22, radius]}
                castShadow={!reducedQuality}
              />
            );
          })
        ) : (
          <instancedMesh
            ref={leafRef}
            args={[SHARED.sphere, leafMat, Math.max(1, config.leaves)]}
            castShadow={!reducedQuality}
          />
        )}

        {accents.length ? (
          <instancedMesh
            ref={accentRef}
            args={[SHARED.blossom, accentMat, Math.max(1, accents.length)]}
          />
        ) : null}

        {season === "winter" && tree.growthStage >= 2 && tree.species !== "pine" ? (
          <mesh
            geometry={SHARED.sphere}
            material={clayMaterial("#f7faf8")}
            position={[0, config.trunk + config.crown * 0.65, 0]}
            scale={[config.spread * 0.55, config.size * 0.35, config.spread * 0.55]}
          />
        ) : null}

        {tree.growthStage === 1 ? (
          <mesh
            geometry={SHARED.sphere}
            material={clayMaterial("#a9cf90")}
            position={[config.radius * 1.4, 0.17, 0]}
            scale={[0.09, 0.05, 0.14]}
            rotation={[0, 0.4, 0]}
          />
        ) : null}
      </group>
    </group>
  );
}
