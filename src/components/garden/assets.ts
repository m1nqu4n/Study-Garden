import * as THREE from "three";

export const SHARED = {
  trunk: new THREE.CylinderGeometry(0.7, 1, 1, 7),
  sphere: new THREE.IcosahedronGeometry(1, 1),
  cone: new THREE.ConeGeometry(1, 1, 8),
  rock: new THREE.DodecahedronGeometry(1, 0),
  disc: new THREE.CylinderGeometry(1, 1, 1, 24),
  ring: new THREE.TorusGeometry(1, 0.06, 6, 32),
  grass: new THREE.ConeGeometry(0.08, 0.32, 4),
  blossom: new THREE.IcosahedronGeometry(0.11, 0),
  stem: new THREE.CylinderGeometry(0.015, 0.02, 0.28, 4),
};

const materials = new Map<string, THREE.MeshStandardMaterial>();

export function clayMaterial(color: string, roughness = 0.88): THREE.MeshStandardMaterial {
  const key = `${color}-${roughness}`;
  let mat = materials.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, flatShading: true });
    materials.set(key, mat);
  }
  return mat;
}

export function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
