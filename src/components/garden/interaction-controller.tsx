"use client";

import type { DailyTree, Season } from "@/types";
import { audioEngine } from "@/lib/audio/audio-engine";
import { useGardenUiStore } from "@/stores/study-store";
import { TreeInstances } from "./tree-instances";

export function InteractionController({
  trees,
  season,
  selectedDate,
  reducedQuality,
}: {
  trees: DailyTree[];
  season: Season;
  selectedDate: string | null;
  reducedQuality: boolean;
}) {
  const selectTree = useGardenUiStore((s) => s.selectTree);
  return (
    <TreeInstances
      trees={trees}
      season={season}
      selectedDate={selectedDate}
      reducedQuality={reducedQuality}
      onSelect={(tree) => {
        audioEngine.playSfx("click");
        selectTree(tree.date, tree.gardenPosition);
      }}
    />
  );
}
