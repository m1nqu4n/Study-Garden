import { parseISO } from "date-fns";
import { getDb } from "../../lib/db/database";
import type { BackupPayload } from "../../lib/validation/backup";
import type {
  DailyTree,
  GardenMilestone,
  GardenSnapshot,
  GrowthStage,
  MilestoneType,
  StudySession,
  TreeSpecies,
  UserSettings,
} from "../../types";
import {
  DEFAULT_SETTINGS,
  SPECIES,
  computeGrowthStage,
  getActiveSegments,
  getDailySeconds,
  getTimerElapsedSeconds,
  splitSessionByDay,
} from "./domain";
import { resolveTreePositions } from "./garden-layout";

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function pickSpecies(): TreeSpecies {
  return SPECIES[Math.floor(Math.random() * SPECIES.length)];
}

export async function resetGarden(): Promise<GardenSnapshot> {
  const db = getDb();
  await db.transaction("rw", db.sessions, db.trees, db.settings, db.activeTimer, db.milestones, async () => {
    await Promise.all([
      db.sessions.clear(),
      db.trees.clear(),
      db.settings.clear(),
      db.activeTimer.clear(),
      db.milestones.clear(),
    ]);
    await db.settings.put({ ...DEFAULT_SETTINGS, id: "user" });
  });
  return loadSnapshot();
}

export async function loadSnapshot(): Promise<GardenSnapshot> {
  const db = getDb();
  const [sessions, trees, settingsRow, timerRow, milestones] = await Promise.all([
    db.sessions.orderBy("startedAt").toArray(),
    db.trees.orderBy("date").toArray(),
    db.settings.get("user"),
    db.activeTimer.get("active"),
    db.milestones.toArray(),
  ]);
  return {
    sessions,
    trees,
    settings: settingsRow ?? DEFAULT_SETTINGS,
    activeTimer: timerRow ?? null,
    milestones,
  };
}

export async function syncTrees(now = Date.now()): Promise<GardenSnapshot> {
  const db = getDb();
  await db.transaction("rw", db.sessions, db.trees, db.settings, db.activeTimer, db.milestones, async () => {
    const [sessions, existingTrees, settingsRow, timerRow] = await Promise.all([
      db.sessions.toArray(),
      db.trees.toArray(),
      db.settings.get("user"),
      db.activeTimer.get("active"),
    ]);
    const settings = settingsRow ?? DEFAULT_SETTINGS;
    const daily = getDailySeconds(sessions, timerRow ?? null, now);
    const existingByDate = new Map(existingTrees.map((t) => [t.date, t]));
    const nextTrees: DailyTree[] = [];

    for (const date of Object.keys(daily).sort()) {
      const seconds = Math.floor(daily[date]);
      if (seconds <= 0) continue;
      const prev = existingByDate.get(date);
      const growthStage: GrowthStage = computeGrowthStage(seconds, settings.growthThresholds);
      if (prev) {
        nextTrees.push({
          ...prev,
          totalDurationSeconds: seconds,
          growthStage,
          updatedAt: now,
        });
      } else {
        nextTrees.push({
          id: `tree-${date}`,
          date,
          species: pickSpecies(),
          totalDurationSeconds: seconds,
          growthStage,
          gardenPosition: { x: 0, z: 0, plotIndex: 0 },
          notes: "",
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    const positions = resolveTreePositions(nextTrees);
    nextTrees.forEach((t, i) => {
      t.gardenPosition = positions[i];
    });

    const keepIds = new Set(nextTrees.map((t) => t.id));
    const removeIds = existingTrees.filter((t) => !keepIds.has(t.id)).map((t) => t.id);
    if (removeIds.length) await db.trees.bulkDelete(removeIds);
    if (nextTrees.length) await db.trees.bulkPut(nextTrees);

    const totalSeconds = nextTrees.reduce((sum, t) => sum + t.totalDurationSeconds, 0);
    const conditions: Array<[MilestoneType, boolean, Record<string, string | number>]> = [
      ["first_tree", nextTrees.length >= 1, { trees: nextTrees.length }],
      ["first_hour", totalSeconds >= 3600, { seconds: 3600 }],
      ["ten_trees", nextTrees.length >= 10, { trees: 10 }],
      ["ten_hours", totalSeconds >= 36000, { seconds: 36000 }],
      ["hundred_hours", totalSeconds >= 360000, { seconds: 360000 }],
    ];
    const existingMilestones = await db.milestones.toArray();
    const achieved = new Set(existingMilestones.map((m) => m.type));
    const cleared = new Set(settings.clearedMilestoneTypes ?? []);
    const toAdd: GardenMilestone[] = conditions
      .filter(([type, ok]) => ok && !achieved.has(type) && !cleared.has(type))
      .map(([type, , metadata]) => ({ id: `milestone-${type}`, type, achievedAt: now, metadata }));
    if (toAdd.length) await db.milestones.bulkPut(toAdd);
  });
  return loadSnapshot();
}

export async function resetMilestones(): Promise<GardenSnapshot> {
  const db = getDb();
  await db.transaction("rw", db.settings, db.milestones, async () => {
    const [settingsRow, current] = await Promise.all([
      db.settings.get("user"),
      db.milestones.toArray(),
    ]);
    const settings = settingsRow ?? DEFAULT_SETTINGS;
    const cleared = Array.from(new Set([...(settings.clearedMilestoneTypes ?? []), ...current.map((m) => m.type)]));
    await db.settings.put({ ...settings, clearedMilestoneTypes: cleared });
    await db.milestones.clear();
  });
  return loadSnapshot();
}

export async function startOrResumeTimer(): Promise<GardenSnapshot> {
  const db = getDb();
  const timer = await db.activeTimer.get("active");
  const now = Date.now();
  if (timer?.status === "running") return loadSnapshot();
  if (timer?.status === "paused") {
    await db.activeTimer.put({ ...timer, status: "running", startedAt: now, pausedAt: null });
  } else {
    await db.activeTimer.put({
      id: "active",
      startedAt: now,
      accumulatedSeconds: 0,
      status: "running",
      pausedAt: null,
      segments: [],
      notes: "",
      lastWarningAt: null,
    });
  }
  return syncTrees(now);
}

export async function pauseTimer(): Promise<GardenSnapshot> {
  const db = getDb();
  const timer = await db.activeTimer.get("active");
  if (!timer || timer.status !== "running") return loadSnapshot();
  const now = Date.now();
  await db.activeTimer.put({
    ...timer,
    accumulatedSeconds: getTimerElapsedSeconds(timer, now),
    status: "paused",
    pausedAt: now,
    segments: [...timer.segments, { start: timer.startedAt, end: now }],
  });
  return syncTrees(now);
}

export async function resumeTimer(): Promise<GardenSnapshot> {
  const db = getDb();
  const timer = await db.activeTimer.get("active");
  if (!timer || timer.status !== "paused") return loadSnapshot();
  const now = Date.now();
  await db.activeTimer.put({ ...timer, status: "running", startedAt: now, pausedAt: null });
  return syncTrees(now);
}

export async function stopTimer(notes?: string): Promise<GardenSnapshot> {
  const db = getDb();
  const timer = await db.activeTimer.get("active");
  if (!timer) return loadSnapshot();
  const now = Date.now();
  const segments = getActiveSegments(timer, now).filter((s) => s.end - s.start >= 500);
  const durationSeconds = Math.floor(segments.reduce((sum, s) => sum + (s.end - s.start) / 1000, 0));
  if (durationSeconds > 0 && segments.length) {
    const session: StudySession = {
      id: makeId(),
      startedAt: segments[0].start,
      endedAt: segments[segments.length - 1].end,
      durationSeconds,
      source: "stopwatch",
      notes: notes ?? timer.notes,
      segments,
      createdAt: now,
      updatedAt: now,
    };
    await db.transaction("rw", db.sessions, db.activeTimer, async () => {
      await db.sessions.put(session);
      await db.activeTimer.delete("active");
    });
  } else {
    await db.activeTimer.delete("active");
  }
  return syncTrees(now);
}

export async function resetTimer(): Promise<GardenSnapshot> {
  const db = getDb();
  await db.activeTimer.delete("active");
  return syncTrees();
}

export async function setTimerNotes(notes: string): Promise<void> {
  const db = getDb();
  const timer = await db.activeTimer.get("active");
  if (timer) await db.activeTimer.put({ ...timer, notes });
}

export async function markInactivityWarning(): Promise<void> {
  const db = getDb();
  const timer = await db.activeTimer.get("active");
  if (timer) await db.activeTimer.put({ ...timer, lastWarningAt: Date.now() });
}

export interface ManualSessionInput {
  date: string;
  durationSeconds?: number;
  startedAt?: number;
  endedAt?: number;
  notes?: string;
}

export async function addManualSession(input: ManualSessionInput): Promise<GardenSnapshot> {
  const db = getDb();
  const now = Date.now();
  let startedAt: number;
  let endedAt: number;

  if (input.startedAt !== undefined && input.endedAt !== undefined) {
    startedAt = input.startedAt;
    endedAt = input.endedAt;
    if (endedAt <= startedAt) throw new Error("End time must be after start time");
  } else {
    const duration = Math.floor(input.durationSeconds ?? 0);
    if (duration <= 0) throw new Error("Duration must be greater than zero");
    const day = parseISO(input.date);
    startedAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12, 0, 0).getTime();
    endedAt = startedAt + duration * 1000;
  }

  const session: StudySession = {
    id: makeId(),
    startedAt,
    endedAt,
    durationSeconds: Math.floor((endedAt - startedAt) / 1000),
    source: "manual",
    notes: input.notes?.trim() ?? "",
    createdAt: now,
    updatedAt: now,
  };
  await db.sessions.put(session);
  return syncTrees(now);
}

export interface SessionPatch {
  notes?: string;
  durationSeconds?: number;
  startedAt?: number;
  endedAt?: number;
}

export async function updateSession(id: string, patch: SessionPatch): Promise<GardenSnapshot> {
  const db = getDb();
  const session = await db.sessions.get(id);
  if (!session) throw new Error("Session not found");
  let { startedAt, endedAt, durationSeconds } = session;
  if (patch.startedAt !== undefined) startedAt = patch.startedAt;
  if (patch.endedAt !== undefined) endedAt = patch.endedAt;
  if (session.source === "manual") {
    if (patch.durationSeconds !== undefined) {
      if (patch.durationSeconds <= 0) throw new Error("Duration must be greater than zero");
      durationSeconds = Math.floor(patch.durationSeconds);
      endedAt = startedAt + durationSeconds * 1000;
    }
    if (endedAt <= startedAt) throw new Error("End time must be after start time");
    durationSeconds = Math.floor((endedAt - startedAt) / 1000);
  }
  await db.sessions.put({
    ...session,
    startedAt,
    endedAt,
    durationSeconds,
    notes: patch.notes ?? session.notes,
    updatedAt: Date.now(),
  });
  return syncTrees();
}

export async function deleteSession(id: string): Promise<GardenSnapshot> {
  const db = getDb();
  await db.sessions.delete(id);
  return syncTrees();
}

export async function setTreeNotes(date: string, notes: string): Promise<GardenSnapshot> {
  const db = getDb();
  const tree = await db.trees.get(`tree-${date}`);
  if (tree) await db.trees.put({ ...tree, notes, updatedAt: Date.now() });
  return loadSnapshot();
}

export async function updateSettings(patch: Partial<UserSettings>): Promise<GardenSnapshot> {
  const db = getDb();
  const current = (await db.settings.get("user")) ?? DEFAULT_SETTINGS;
  const merged: UserSettings = {
    ...current,
    ...patch,
    id: "user",
    audio: { ...current.audio, ...patch.audio },
    camera: { ...current.camera, ...patch.camera },
  };
  if (merged.growthThresholds[0] >= merged.growthThresholds[1] ||
      merged.growthThresholds[1] >= merged.growthThresholds[2] ||
      merged.growthThresholds[2] >= merged.growthThresholds[3]) {
    throw new Error("Growth thresholds must increase");
  }
  await db.settings.put(merged);
  return syncTrees();
}

export function buildBackup(snapshot: GardenSnapshot): BackupPayload {
  return {
    format: "study-garden-backup",
    version: 1,
    exportedAt: Date.now(),
    data: {
      sessions: snapshot.sessions,
      trees: snapshot.trees,
      settings: snapshot.settings,
      activeTimer: snapshot.activeTimer,
      milestones: snapshot.milestones,
    },
  };
}

export async function restoreBackup(backup: BackupPayload): Promise<GardenSnapshot> {
  const db = getDb();
  await db.transaction("rw", db.sessions, db.trees, db.settings, db.activeTimer, db.milestones, async () => {
    await Promise.all([
      db.sessions.clear(),
      db.trees.clear(),
      db.settings.clear(),
      db.activeTimer.clear(),
      db.milestones.clear(),
    ]);
    await db.sessions.bulkPut(backup.data.sessions);
    await db.trees.bulkPut(backup.data.trees);
    await db.settings.put(backup.data.settings);
    if (backup.data.activeTimer) await db.activeTimer.put(backup.data.activeTimer);
    await db.milestones.bulkPut(backup.data.milestones);
  });
  return syncTrees();
}

export function getSessionsForDate(sessions: StudySession[], date: string): StudySession[] {
  return sessions
    .filter((s) => Object.keys(splitSessionByDay(s)).includes(date))
    .sort((a, b) => a.startedAt - b.startedAt);
}
