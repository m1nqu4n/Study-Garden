"use client";

import * as React from "react";
import { Canvas } from "@react-three/fiber";
import type { DailyTree, Season, UserSettings } from "@/types";
import { useGardenUiStore } from "@/stores/study-store";
import { GardenScene } from "./garden-scene";

export default function GardenCanvas({
  trees,
  season,
  settings,
  selectedDate,
  christmas,
}: {
  trees: DailyTree[];
  season: Season;
  settings: UserSettings;
  selectedDate: string | null;
  christmas: boolean;
}) {
  const selectTree = useGardenUiStore((s) => s.selectTree);
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, settings.reducedQuality ? 1 : 1.5]}
      shadows={settings.reducedQuality ? false : "percentage"}
      onPointerMissed={() => selectTree(null)}
      gl={{ antialias: !settings.reducedQuality, powerPreference: "high-performance", alpha: false }}
      style={{ width: "100%", height: "100%" }}
    >
      <GardenScene trees={trees} season={season} settings={settings} selectedDate={selectedDate} christmas={christmas} />
    </Canvas>
  );
}
