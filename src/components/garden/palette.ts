import type { Season, TreeSpecies } from "@/types";

export interface SeasonPalette {
  ground: string;
  groundEdge: string;
  soil: string;
  sky: string;
  fog: string;
  ambient: string;
  sun: string;
  water: string;
  flowers: string[];
  grass: string[];
  ambientIntensity: number;
  sunIntensity: number;
}

export const SEASON_PALETTES: Record<Season, SeasonPalette> = {
  spring: {
    ground: "#b9d9a4",
    groundEdge: "#a7cc93",
    soil: "#c8b192",
    sky: "#f6f3e8",
    fog: "#f6f3e8",
    ambient: "#fff7e8",
    sun: "#fff3d6",
    water: "#a8d6d4",
    flowers: ["#f6c4d1", "#f8e6a5", "#d9c9ee", "#fff4dc"],
    grass: ["#8fbe7d", "#a2ce8c", "#7eb171"],
    ambientIntensity: 1.15,
    sunIntensity: 1.35,
  },
  summer: {
    ground: "#a7ce8d",
    groundEdge: "#94bd7c",
    soil: "#c2a582",
    sky: "#f3f7e9",
    fog: "#f3f7e9",
    ambient: "#fffbf0",
    sun: "#fff0c4",
    water: "#9bd3d6",
    flowers: ["#f8dc8e", "#f5b8a8", "#fff1cc", "#e6c6ee"],
    grass: ["#7eb36b", "#8ec17a", "#6da661"],
    ambientIntensity: 1.2,
    sunIntensity: 1.5,
  },
  autumn: {
    ground: "#d5c18e",
    groundEdge: "#c4ad7b",
    soil: "#b69778",
    sky: "#f8efe2",
    fog: "#f8efe2",
    ambient: "#fff1df",
    sun: "#ffd9aa",
    water: "#abc9c4",
    flowers: ["#e5a374", "#f0c687", "#d68c78", "#f4dfae"],
    grass: ["#c6a96d", "#d3b87c", "#b79c65"],
    ambientIntensity: 1.05,
    sunIntensity: 1.25,
  },
  winter: {
    ground: "#dfe8e2",
    groundEdge: "#cddbd2",
    soil: "#c3bab0",
    sky: "#eaf1f2",
    fog: "#eaf1f2",
    ambient: "#f2f7ff",
    sun: "#f7fbff",
    water: "#bdd6dc",
    flowers: ["#ffffff", "#dfeaf0", "#e8d7df"],
    grass: ["#c7d5cc", "#d6e2d9", "#bacac1"],
    ambientIntensity: 1.1,
    sunIntensity: 1.25,
  },
};

export const SPECIES_COLORS: Record<TreeSpecies, { trunk: string; leaf: string; accent: string }> = {
  oak: { trunk: "#a68162", leaf: "#8ebd7d", accent: "#b5d59c" },
  cherry: { trunk: "#9d7668", leaf: "#f0b9c6", accent: "#f8d6de" },
  pine: { trunk: "#8f6f56", leaf: "#7aa88b", accent: "#99c2a4" },
  maple: { trunk: "#a2765a", leaf: "#dfa06e", accent: "#efc084" },
  willow: { trunk: "#9d8468", leaf: "#a9cb91", accent: "#c6ddb0" },
};

export function blendHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ar = (pa >> 16) & 255, ag = (pa >> 8) & 255, ab = pa & 255;
  const br = (pb >> 16) & 255, bg = (pb >> 8) & 255, bb = pb & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

export function seasonalLeafColor(species: TreeSpecies, season: Season): string {
  const base = SPECIES_COLORS[species].leaf;
  if (season === "spring") return blendHex(base, "#c8e4b0", species === "cherry" ? 0.05 : 0.22);
  if (season === "summer") return blendHex(base, "#79b374", species === "cherry" ? 0.05 : 0.15);
  if (season === "autumn") return blendHex(base, "#e2a25f", species === "pine" ? 0.12 : 0.55);
  return blendHex(base, "#e6eeea", species === "pine" ? 0.45 : 0.42);
}
