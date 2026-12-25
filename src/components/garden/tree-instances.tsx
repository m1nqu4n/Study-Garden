"use client";

import type { DailyTree, Season } from "@/types";
import { TreeModel } from "./tree-model";

export function TreeInstances({
  trees,
  season,
  selectedDate,
  reducedQuality,
  onSelect,
}: {
  trees: DailyTree[];
  season: Season;
  selectedDate: string | null;
  reducedQuality: boolean;
  onSelect: (tree: DailyTree) => void;
}) {
  return (
    <group>
      {trees.map((tree) => (
        <TreeModel
          key={tree.id}
          tree={tree}
          season={season}
          selected={selectedDate === tree.date}
          reducedQuality={reducedQuality}
          onSelect={onSelect}
        />
      ))}
    </group>
  );
}
