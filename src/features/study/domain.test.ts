import assert from "node:assert/strict";
import { test } from "node:test";
import type { ActiveTimer, StudySession, UserSettings } from "../../types/index.ts";
import { backupSchema } from "../../lib/validation/backup.ts";
import {
  DEFAULT_SETTINGS,
  DEFAULT_THRESHOLDS,
  buildHeatmapYear,
  computeGrowthStage,
  computeStatistics,
  dateKey,
  getDailySeconds,
  getSeasonForDate,
  getTimerElapsedSeconds,
  isChristmasDate,
  splitSessionByDay,
} from "./domain.ts";

function local(day: number, hour: number, minute = 0): number {
  return new Date(2026, 11, day, hour, minute, 0).getTime();
}

function session(startedAt: number, endedAt: number, extra: Partial<StudySession> = {}): StudySession {
  return {
    id: `s-${startedAt}-${endedAt}`,
    startedAt,
    endedAt,
    durationSeconds: Math.floor((endedAt - startedAt) / 1000),
    source: "manual",
    notes: "",
    createdAt: startedAt,
    updatedAt: endedAt,
    ...extra,
  };
}

test("splitSessionByDay splits midnight sessions by local calendar date", () => {
  const s = session(local(23, 23, 30), local(24, 0, 20));
  const result = splitSessionByDay(s);
  assert.equal(result["2026-12-23"], 1800);
  assert.equal(result["2026-12-24"], 1200);
});

test("splitSessionByDay uses recorded segments when pauses occurred", () => {
  const s = session(local(23, 23, 0), local(24, 1, 0), {
    segments: [
      { start: local(23, 23, 0), end: local(23, 23, 45) },
      { start: local(24, 0, 10), end: local(24, 0, 25) },
    ],
  });
  const result = splitSessionByDay(s);
  assert.equal(result["2026-12-23"], 2700);
  assert.equal(result["2026-12-24"], 900);
});

test("getTimerElapsedSeconds accumulates paused and running segments", () => {
  const timer: ActiveTimer = {
    id: "active",
    startedAt: local(23, 23, 0),
    accumulatedSeconds: 900,
    status: "running",
    pausedAt: null,
    segments: [{ start: local(23, 22, 45), end: local(23, 23, 0) }],
    notes: "",
    lastWarningAt: null,
  };
  assert.equal(getTimerElapsedSeconds(timer, local(23, 23, 30)), 2700);
  assert.equal(getTimerElapsedSeconds({ ...timer, status: "paused" }, local(23, 23, 30)), 900);
});

test("getDailySeconds adds an active running timer to daily totals", () => {
  const timer: ActiveTimer = {
    id: "active",
    startedAt: local(23, 23, 50),
    accumulatedSeconds: 0,
    status: "running",
    pausedAt: null,
    segments: [],
    notes: "",
    lastWarningAt: null,
  };
  const daily = getDailySeconds([session(local(23, 10, 0), local(23, 10, 15))], timer, local(24, 0, 10));
  assert.equal(Math.floor(daily["2026-12-23"]), 900 + 600);
  assert.equal(Math.floor(daily["2026-12-24"]), 600);
});

test("computeGrowthStage uses increasing thresholds", () => {
  const t = DEFAULT_THRESHOLDS;
  assert.equal(computeGrowthStage(t[0] - 1, t), 1);
  assert.equal(computeGrowthStage(t[0], t), 2);
  assert.equal(computeGrowthStage(t[1], t), 3);
  assert.equal(computeGrowthStage(t[2], t), 4);
  assert.equal(computeGrowthStage(t[3], t), 5);
});

test("buildHeatmapYear marks future, no-data, active, and studied states", () => {
  const now = local(24, 12, 0);
  const weeks = buildHeatmapYear(
    2026,
    { "2026-12-23": 2700, "2026-12-24": 1800 },
    DEFAULT_SETTINGS.dailyGoalSeconds,
    "2026-12-20",
    "2026-12-24",
    now,
  );
  const byDate = Object.fromEntries(
    weeks.flatMap((w) => w.days).filter((d): d is NonNullable<typeof d> => d !== null).map((d) => [d.date, d]),
  );
  assert.equal(byDate["2026-12-23"].state, "studied");
  assert.equal(byDate["2026-12-23"].level, 4);
  assert.equal(byDate["2026-12-24"].state, "studied");
  assert.equal(byDate["2026-12-24"].level, 3);
  assert.equal(byDate["2026-12-25"].state, "future");
  assert.equal(byDate["2026-12-21"].state, "not-studied");
  assert.equal(byDate["2026-12-19"].state, "no-data");
});

test("buildHeatmapYear marks active date when no seconds recorded yet", () => {
  const now = local(24, 12, 0);
  const weeks = buildHeatmapYear(2026, {}, 2700, "2026-12-20", "2026-12-24", now);
  const day = weeks.flatMap((w) => w.days).find((d) => d?.date === "2026-12-24");
  assert.equal(day?.state, "active");
});

test("computeStatistics derives totals from sessions only", () => {
  const now = local(24, 12, 0);
  const sessions = [
    session(local(23, 10, 0), local(23, 11, 0)),
    session(local(24, 9, 0), local(24, 9, 30)),
  ];
  const stats = computeStatistics(sessions, [], now);
  assert.equal(stats.totalSeconds, 5400);
  assert.equal(stats.totalDays, 2);
  assert.equal(stats.longestSessionSeconds, 3600);
  assert.equal(stats.completedSessions, 2);
  assert.equal(stats.daily.at(-1)?.date, dateKey(now));
  assert.equal(stats.daily.at(-1)?.seconds, 1800);
});

test("Christmas window covers 24 and 25 December only", () => {
  assert.equal(isChristmasDate(new Date(2026, 11, 24, 0, 0, 0)), true);
  assert.equal(isChristmasDate(new Date(2026, 11, 25, 23, 59, 59)), true);
  assert.equal(isChristmasDate(new Date(2026, 11, 26, 0, 0, 0)), false);
  assert.equal(isChristmasDate(new Date(2026, 11, 23, 23, 59, 59)), false);
});

test("getSeasonForDate uses winter on Christmas dates in automatic mode and respects fixed seasons", () => {
  assert.equal(getSeasonForDate(new Date(2026, 11, 24, 12), "automatic"), "winter");
  assert.equal(getSeasonForDate(new Date(2026, 11, 25, 12), "automatic"), "winter");
  assert.equal(getSeasonForDate(new Date(2026, 11, 24, 12), "spring"), "spring");
  assert.equal(getSeasonForDate(new Date(2026, 11, 25, 12), "summer"), "summer");
  assert.equal(getSeasonForDate(new Date(2026, 11, 26, 0), "automatic"), "winter");
  assert.equal(getSeasonForDate(new Date(2026, 11, 26, 0), "spring"), "spring");
});

test("backupSchema validates import format and rejects invalid thresholds", () => {
  const settings: UserSettings = DEFAULT_SETTINGS;
  const valid = {
    format: "study-garden-backup",
    version: 1,
    exportedAt: Date.now(),
    data: { sessions: [], trees: [], settings, activeTimer: null, milestones: [] },
  };
  assert.equal(backupSchema.safeParse(valid).success, true);
  const invalid = {
    ...valid,
    data: { ...valid.data, settings: { ...settings, growthThresholds: [900, 900, 5400, 10800] } },
  };
  assert.equal(backupSchema.safeParse(invalid).success, false);
});
