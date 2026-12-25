export type SessionSource = "stopwatch" | "manual";
export type Season = "spring" | "summer" | "autumn" | "winter";
export type TreeSpecies = "oak" | "cherry" | "pine" | "maple" | "willow";
export type GrowthStage = 1 | 2 | 3 | 4 | 5;
export type ThemeName = "cream" | "sage" | "dusk";
export type AmbientType = "birds" | "wind" | "water" | "leaves";

export interface TimeSegment {
  start: number;
  end: number;
}

export interface StudySession {
  id: string;
  startedAt: number;
  endedAt: number;
  durationSeconds: number;
  source: SessionSource;
  notes: string;
  segments?: TimeSegment[];
  createdAt: number;
  updatedAt: number;
}

export interface GardenPosition {
  x: number;
  z: number;
  plotIndex: number;
}

export interface DailyTree {
  id: string;
  date: string;
  species: TreeSpecies;
  totalDurationSeconds: number;
  growthStage: GrowthStage;
  gardenPosition: GardenPosition;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface AudioSettings {
  muted: boolean;
  music: number;
  ambient: number;
  sfx: number;
  ambientType: AmbientType;
}

export interface CameraSettings {
  zoom: number;
  autoRotate: boolean;
}

export interface UserSettings {
  id: "user";
  dailyGoalSeconds: number;
  growthThresholds: [number, number, number, number];
  theme: ThemeName;
  seasonMode: "automatic" | Season;
  reducedQuality: boolean;
  audio: AudioSettings;
  camera: CameraSettings;
  inactivityWarningSeconds: number;
  clearedMilestoneTypes?: MilestoneType[];
}

export interface ActiveTimer {
  id: "active";
  startedAt: number;
  accumulatedSeconds: number;
  status: "running" | "paused";
  pausedAt: number | null;
  segments: TimeSegment[];
  notes: string;
  lastWarningAt: number | null;
}

export type MilestoneType =
  | "first_tree"
  | "first_hour"
  | "ten_trees"
  | "ten_hours"
  | "hundred_hours";

export interface GardenMilestone {
  id: string;
  type: MilestoneType;
  achievedAt: number;
  metadata: Record<string, string | number>;
}

export interface GardenSnapshot {
  sessions: StudySession[];
  trees: DailyTree[];
  settings: UserSettings;
  activeTimer: ActiveTimer | null;
  milestones: GardenMilestone[];
}
