"use client";

import type { SeasonPalette } from "./palette";

export function GardenLighting({
  palette,
  reducedQuality,
}: {
  palette: SeasonPalette;
  reducedQuality: boolean;
}) {
  return (
    <>
      <ambientLight intensity={palette.ambientIntensity} color={palette.ambient} />
      <hemisphereLight args={[palette.sky, palette.ground, 0.65]} />
      <directionalLight
        position={[8, 14, 6]}
        intensity={palette.sunIntensity}
        color={palette.sun}
        castShadow={!reducedQuality}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0005}
      />
    </>
  );
}
