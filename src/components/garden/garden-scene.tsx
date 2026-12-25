"use client";

import * as React from "react";
import { useThree } from "@react-three/fiber";
import type { DailyTree, Season, UserSettings } from "@/types";
import { getGardenRadius } from "@/features/study/domain";
import { getChristmasTreePosition } from "@/features/study/garden-layout";
import { SEASON_PALETTES } from "./palette";
import { ChristmasTree } from "./christmas-tree";
import { GardenCamera } from "./garden-camera";
import { GardenLighting } from "./garden-lighting";
import { GardenTerrain } from "./garden-terrain";
import { EnvironmentProps } from "./environment-props";
import { InteractionController } from "./interaction-controller";

function InvalidateOnChange({
  trees,
  season,
  radius,
  selectedDate,
  settings,
  christmas,
}: {
  trees: DailyTree[];
  season: Season;
  radius: number;
  selectedDate: string | null;
  settings: UserSettings;
  christmas: boolean;
}) {
  const { invalidate } = useThree();
  React.useEffect(() => {
    invalidate();
  }, [invalidate, trees, season, radius, selectedDate, settings, christmas]);
  return null;
}

export function GardenScene({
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
  const palette = SEASON_PALETTES[season];
  const totalSeconds = trees.reduce((sum, t) => sum + t.totalDurationSeconds, 0);
  const radius = getGardenRadius(totalSeconds);
  const reducedQuality = settings.reducedQuality;
  const christmasPosition = christmas ? getChristmasTreePosition(trees) : null;

  return (
    <>
      <color attach="background" args={[palette.sky]} />
      <fog attach="fog" args={[palette.fog, radius * 3.8, radius * 7.5]} />
      <GardenLighting palette={palette} reducedQuality={reducedQuality} />
      <GardenTerrain
        radius={radius}
        season={season}
        palette={palette}
        reducedQuality={reducedQuality}
      />
      <EnvironmentProps
        radius={radius}
        season={season}
        palette={palette}
        reducedQuality={reducedQuality}
      />
      {christmasPosition ? (
        <ChristmasTree position={christmasPosition} reducedQuality={reducedQuality} />
      ) : null}
      <InteractionController
        trees={trees}
        season={season}
        selectedDate={selectedDate}
        reducedQuality={reducedQuality}
      />
      <GardenCamera
        radius={radius}
        zoomPreference={settings.camera.zoom}
        autoRotate={settings.camera.autoRotate}
      />
      <InvalidateOnChange
        trees={trees}
        season={season}
        radius={radius}
        selectedDate={selectedDate}
        settings={settings}
        christmas={christmas}
      />
    </>
  );
}
