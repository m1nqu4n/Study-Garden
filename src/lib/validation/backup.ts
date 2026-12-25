import { z } from "zod";

const timeSegmentSchema = z.object({
  start: z.number().finite(),
  end: z.number().finite(),
});

const sessionSchema = z.object({
  id: z.string().min(1),
  startedAt: z.number().finite(),
  endedAt: z.number().finite(),
  durationSeconds: z.number().positive(),
  source: z.enum(["stopwatch", "manual"]),
  notes: z.string(),
  segments: z.array(timeSegmentSchema).optional(),
  createdAt: z.number().finite(),
  updatedAt: z.number().finite(),
});

const treeSchema = z.object({
  id: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  species: z.enum(["oak", "cherry", "pine", "maple", "willow"]),
  totalDurationSeconds: z.number().min(0),
  growthStage: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  gardenPosition: z.object({
    x: z.number().finite(),
    z: z.number().finite(),
    plotIndex: z.number().int().min(0),
  }),
  notes: z.string(),
  createdAt: z.number().finite(),
  updatedAt: z.number().finite(),
});

const settingsSchema = z.object({
  id: z.literal("user"),
  dailyGoalSeconds: z.number().positive(),
  growthThresholds: z.tuple([
    z.number().positive(),
    z.number().positive(),
    z.number().positive(),
    z.number().positive(),
  ]).refine((t) => t[0] < t[1] && t[1] < t[2] && t[2] < t[3], "Thresholds must increase"),
  theme: z.enum(["cream", "sage", "dusk"]),
  seasonMode: z.enum(["automatic", "spring", "summer", "autumn", "winter"]),
  reducedQuality: z.boolean(),
  audio: z.object({
    muted: z.boolean(),
    music: z.number().min(0).max(1),
    ambient: z.number().min(0).max(1),
    sfx: z.number().min(0).max(1),
    ambientType: z.enum(["birds", "wind", "water", "leaves"]),
  }),
  camera: z.object({
    zoom: z.number().min(0.5).max(2.5),
    autoRotate: z.boolean(),
  }),
  inactivityWarningSeconds: z.number().positive(),
  clearedMilestoneTypes: z.array(z.enum(["first_tree", "first_hour", "ten_trees", "ten_hours", "hundred_hours"])).optional(),
});

const activeTimerSchema = z.object({
  id: z.literal("active"),
  startedAt: z.number().finite(),
  accumulatedSeconds: z.number().min(0),
  status: z.enum(["running", "paused"]),
  pausedAt: z.number().finite().nullable(),
  segments: z.array(timeSegmentSchema),
  notes: z.string(),
  lastWarningAt: z.number().finite().nullable(),
});

const milestoneSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["first_tree", "first_hour", "ten_trees", "ten_hours", "hundred_hours"]),
  achievedAt: z.number().finite(),
  metadata: z.record(z.string(), z.union([z.string(), z.number()])),
});

export const backupSchema = z.object({
  format: z.literal("study-garden-backup"),
  version: z.literal(1),
  exportedAt: z.number().finite(),
  data: z.object({
    sessions: z.array(sessionSchema),
    trees: z.array(treeSchema),
    settings: settingsSchema,
    activeTimer: activeTimerSchema.nullable(),
    milestones: z.array(milestoneSchema),
  }),
});

export type BackupPayload = z.infer<typeof backupSchema>;
