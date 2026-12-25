"use client";

import * as React from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { SHARED, clayMaterial, seededRandom } from "./assets";

const DUMMY = new THREE.Object3D();

const STAR_GEOMETRY = (() => {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? 1 : 0.44;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
  geometry.translate(0, 0, -0.05);
  return geometry;
})();

const TIERS = [
  { y: 0.72, radius: 0.66, height: 0.75, color: "#6e9b78" },
  { y: 1.18, radius: 0.52, height: 0.68, color: "#7ba986" },
  { y: 1.62, radius: 0.36, height: 0.62, color: "#88b591" },
];

const DECORATIONS = (() => {
  const rand = seededRandom("christmas-decorations");
  const colors = ["#d97b73", "#f2cf7c", "#fff1d6", "#8fb8cf"];
  const out: { pos: [number, number, number]; color: string }[] = [];
  TIERS.forEach((tier, t) => {
    const count = 6 - t;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + t * 0.55;
      const f = 0.28 + rand() * 0.36;
      const r = tier.radius * (1 - f) + 0.04;
      const y = tier.y - tier.height / 2 + f * tier.height;
      out.push({
        pos: [Math.cos(angle) * r, y, Math.sin(angle) * r],
        color: colors[(i + t) % colors.length],
      });
    }
  });
  return out;
})();

const GARLANDS: { y: number; scale: number }[] = [
  { y: 0.55, scale: 0.48 },
  { y: 1.05, scale: 0.36 },
  { y: 1.48, scale: 0.26 },
];

export function ChristmasTree({
  position,
  reducedQuality,
}: {
  position: [number, number];
  reducedQuality: boolean;
}) {
  const { invalidate } = useThree();
  const baublesRef = React.useRef<THREE.InstancedMesh>(null);

  React.useLayoutEffect(() => {
    const mesh = baublesRef.current;
    if (!mesh) return;
    DECORATIONS.forEach((d, i) => {
      DUMMY.position.set(...d.pos);
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.scale.setScalar(1.35);
      DUMMY.updateMatrix();
      mesh.setMatrixAt(i, DUMMY.matrix);
      mesh.setColorAt(i, new THREE.Color(d.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [invalidate]);

  return (
    <group position={[position[0], 0.13, position[1]]}>
      <mesh position={[0, 0.22, 0]} castShadow={!reducedQuality}>
        <cylinderGeometry args={[0.08, 0.11, 0.44, 7]} />
        <primitive object={clayMaterial("#8f6f56")} attach="material" />
      </mesh>
      {TIERS.map((tier) => (
        <mesh
          key={tier.y}
          geometry={SHARED.cone}
          material={clayMaterial(tier.color)}
          position={[0, tier.y, 0]}
          scale={[tier.radius, tier.height, tier.radius]}
          castShadow={!reducedQuality}
        />
      ))}
      <instancedMesh
        ref={baublesRef}
        args={[SHARED.blossom, clayMaterial("#ffffff", 0.45), DECORATIONS.length]}
      />
      {!reducedQuality
        ? GARLANDS.map((g) => (
            <mesh
              key={g.y}
              geometry={SHARED.ring}
              material={clayMaterial("#f2dca8", 0.55)}
              position={[0, g.y, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              scale={g.scale}
            />
          ))
        : null}
      <mesh
        geometry={STAR_GEOMETRY}
        position={[0, 2.03, 0]}
        rotation={[0, Math.PI / 4, 0]}
        scale={0.34}
      >
        <meshStandardMaterial
          color="#ffd87a"
          emissive="#f5bc52"
          emissiveIntensity={reducedQuality ? 0.55 : 1.1}
          roughness={0.45}
          metalness={0.15}
          flatShading
        />
      </mesh>
      {!reducedQuality ? <pointLight position={[0, 2.05, 0]} color="#ffe0a3" intensity={0.6} distance={3} /> : null}
    </group>
  );
}
