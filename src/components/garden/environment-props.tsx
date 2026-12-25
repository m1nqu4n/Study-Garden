"use client";

import * as React from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Season } from "@/types";
import type { SeasonPalette } from "./palette";
import { getDoorToPondPath } from "@/features/study/garden-layout";
import { SHARED, clayMaterial, seededRandom } from "./assets";

const DUMMY = new THREE.Object3D();

export function EnvironmentProps({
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
  const rockRef = React.useRef<THREE.InstancedMesh>(null);
  const pathRef = React.useRef<THREE.InstancedMesh>(null);
  const { points, pondX, pondZ, pondRadius } = getDoorToPondPath(radius);

  const rocks = React.useMemo(() => {
    const rand = seededRandom("rocks");
    const out: { pos: [number, number, number]; scale: [number, number, number]; rot: number }[] = [];
    for (let i = 0; i < (reducedQuality ? 10 : 18); i++) {
      const angle = rand() * Math.PI * 2;
      const dist = (0.55 + rand() * 0.38) * radius;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (Math.hypot(x - pondX, z - pondZ) < pondRadius + 0.35) continue;
      const s = 0.16 + rand() * 0.22;
      out.push({ pos: [x, 0.13 + s * 0.45, z], scale: [s * 1.2, s * 0.75, s], rot: rand() * Math.PI });
    }
    return out;
  }, [radius, pondX, pondZ, pondRadius, reducedQuality]);

  React.useLayoutEffect(() => {
    const rockMesh = rockRef.current;
    const pathMesh = pathRef.current;
    if (!rockMesh || !pathMesh) return;
    rocks.forEach((r, i) => {
      DUMMY.position.set(...r.pos);
      DUMMY.rotation.set(0, r.rot, 0);
      DUMMY.scale.set(...r.scale);
      DUMMY.updateMatrix();
      rockMesh.setMatrixAt(i, DUMMY.matrix);
    });
    rockMesh.count = rocks.length;
    rockMesh.instanceMatrix.needsUpdate = true;

    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const [bx, bz] = points[i];
      const segment = Math.hypot(bx - ax, bz - az);
      DUMMY.position.set((ax + bx) / 2, 0.145, (az + bz) / 2);
      DUMMY.rotation.set(0, Math.atan2(bx - ax, bz - az), 0);
      DUMMY.scale.set(0.34, 0.03, segment / 2 + 0.34);
      DUMMY.updateMatrix();
      pathMesh.setMatrixAt(i - 1, DUMMY.matrix);
    }
    pathMesh.count = points.length - 1;
    pathMesh.instanceMatrix.needsUpdate = true;
    invalidate();
  }, [rocks, points, invalidate]);

  return (
    <group>
      <group position={[0, 0.13, 0]}>
        <mesh position={[0, 0.28, 0]} castShadow={!reducedQuality} receiveShadow={!reducedQuality}>
          <boxGeometry args={[1.35, 0.56, 1.15]} />
          <primitive object={clayMaterial("#f4e8d2")} attach="material" />
        </mesh>
        <mesh position={[0, 0.78, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={!reducedQuality}>
          <coneGeometry args={[1.08, 0.68, 4]} />
          <primitive object={clayMaterial(season === "winter" ? "#f3f6f6" : "#c98878")} attach="material" />
        </mesh>
        <mesh position={[0, 0.22, 0.585]}>
          <boxGeometry args={[0.32, 0.44, 0.04]} />
          <primitive object={clayMaterial("#a98167")} attach="material" />
        </mesh>
        <mesh position={[0.42, 0.36, 0.585]}>
          <boxGeometry args={[0.26, 0.22, 0.04]} />
          <primitive object={clayMaterial("#f5df9f")} attach="material" />
        </mesh>
        <mesh position={[-0.38, -0.06, -0.24]}>
          <boxGeometry args={[0.22, 0.5, 0.22]} />
          <primitive object={clayMaterial("#d4bfae")} attach="material" />
        </mesh>
      </group>

      <instancedMesh
        ref={pathRef}
        args={[SHARED.disc, clayMaterial(season === "winter" ? "#e7eceb" : "#e4d8c1"), points.length]}
        receiveShadow={!reducedQuality}
      />

      <group position={[pondX, 0.13, pondZ]}>
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[pondRadius + 0.16, 28]} />
          <primitive object={clayMaterial("#d6c9b1")} attach="material" />
        </mesh>
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[pondRadius, 28]} />
          <primitive object={clayMaterial(palette.water, 0.35)} attach="material" />
        </mesh>
        {[
          [0.35 * pondRadius, 0.3 * pondRadius],
          [-0.4 * pondRadius, -0.25 * pondRadius],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.04, lz]} rotation={[-Math.PI / 2, 0, i]}>
            <circleGeometry args={[0.17, 10, 0, Math.PI * 1.8]} />
            <primitive object={clayMaterial("#8db989")} attach="material" />
          </mesh>
        ))}
      </group>

      <group position={[pondX * 0.58, 0.14, pondZ * 0.58]} rotation={[0, -0.65, 0]}>
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[1.1, 0.08, 0.5]} />
          <primitive object={clayMaterial("#c49d78")} attach="material" />
        </mesh>
        {[-0.22, 0.22].map((z) => (
          <mesh key={z} position={[0, 0.18, z]}>
            <boxGeometry args={[1.12, 0.05, 0.05]} />
            <primitive object={clayMaterial("#b48b68")} attach="material" />
          </mesh>
        ))}
      </group>

      <instancedMesh
        ref={rockRef}
        args={[SHARED.rock, clayMaterial("#b9b2a4"), Math.max(1, rocks.length)]}
      />

      {[
        [1.65, 1.25],
        [-1.5, -1.55],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0.13, z]}>
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.035, 0.05, 0.7, 6]} />
            <primitive object={clayMaterial("#8f7c6a")} attach="material" />
          </mesh>
          <mesh position={[0, 0.76, 0]}>
            <sphereGeometry args={[0.12, 10, 8]} />
            <meshStandardMaterial
              color="#ffe5a8"
              emissive="#f6cf82"
              emissiveIntensity={reducedQuality ? 0.4 : 0.8}
              roughness={0.6}
            />
          </mesh>
          <mesh position={[0, 0.9, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.16, 0.14, 4]} />
            <primitive object={clayMaterial("#8f7c6a")} attach="material" />
          </mesh>
        </group>
      ))}

      {season === "winter" ? (
        <mesh position={[pondX, 0.045, pondZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[pondRadius * 0.9, 24]} />
          <primitive object={clayMaterial("#d9e9ec", 0.2)} attach="material" />
        </mesh>
      ) : null}
    </group>
  );
}
