import {
  addDays,
  differenceInCalendarDays,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import type {
  ActiveTimer,
  DailyTree,
  GrowthStage,
  Season,
  StudySession,
  TimeSegment,
  TreeSpecies,
  UserSettings,
} from "../../types";

export const DEFAULT_THRESHOLDS: [number, number, number, number] = [
  15 * 60,
  45 * 60,
  90 * 60,
  180 * 60,
];

export const DEFAULT_SETTINGS: UserSettings = {
  id: "user",
  dailyGoalSeconds: 45 * 60,
  growthThresholds: DEFAULT_THRESHOLDS,
  theme: "cream",
  seasonMode: "automatic",
  reducedQuality: false,
  audio: {
    muted: true,
    music: 0.25,
    ambient: 0.35,
    sfx: 0.4,
    ambientType: "birds",
  },
  camera: {
    zoom: 1,
    autoRotate: false,
  },
  inactivityWarningSeconds: 60 * 60,
};

export const SPECIES: TreeSpecies[] = ["oak", "cherry", "pine", "maple", "willow"];

export const SPECIES_LABELS: Record<TreeSpecies, string> = {
  oak: "Oak",
  cherry: "Cherry Blossom",
  pine: "Pine",
  maple: "Maple",
  willow: "Willow",
};

export const STAGE_LABELS: Record<GrowthStage, string> = {
  1: "Seedling",
  2: "Young tree",
  3: "Developing tree",
  4: "Mature tree",
  5: "Fully grown tree",
};

export const SEASON_LABELS: Record<Season, string> = {
  spring: "Spring",
  summer: "Summer",
  autumn: "Autumn",
  winter: "Winter",
};

export function dateKey(input: Date | number | string): string {
  if (typeof input === "string") return input.length === 10 ? input : format(parseISO(input), "yyyy-MM-dd");
  return format(new Date(input), "yyyy-MM-dd");
}

export function dayBounds(key: string): TimeSegment {
  const day = parseISO(key);
  return { start: startOfDay(day).getTime(), end: startOfDay(addDays(day, 1)).getTime() };
}

export function getActiveSegments(timer: ActiveTimer | null, now = Date.now()): TimeSegment[] {
  if (!timer) return [];
  const committed = timer.segments.filter((s) => s.end > s.start);
  if (timer.status === "running") {
    const end = Math.max(timer.startedAt, now);
    return [...committed, { start: timer.startedAt, end }];
  }
  return committed;
}

export function getTimerElapsedSeconds(timer: ActiveTimer | null, now = Date.now()): number {
  if (!timer) return 0;
  const committed = timer.segments.reduce((sum, s) => sum + Math.max(0, (s.end - s.start) / 1000), 0);
  const running = timer.status === "running" ? Math.max(0, (now - timer.startedAt) / 1000) : 0;
  return Math.floor(committed + running);
}

export function splitSessionByDay(session: StudySession): Record<string, number> {
  const segments = session.segments?.length
    ? session.segments
    : [{ start: session.startedAt, end: session.endedAt }];
  const result: Record<string, number> = {};
  for (const segment of segments) {
    if (segment.end <= segment.start) continue;
    let cursor = startOfDay(new Date(segment.start));
    while (cursor.getTime() < segment.end) {
      const next = startOfDay(addDays(cursor, 1));
      const overlapStart = Math.max(segment.start, cursor.getTime());
      const overlapEnd = Math.min(segment.end, next.getTime());
      if (overlapEnd > overlapStart) {
        const key = dateKey(cursor);
        result[key] = (result[key] ?? 0) + (overlapEnd - overlapStart) / 1000;
      }
      cursor = next;
    }
  }
  return result;
}

export function getDailySeconds(
  sessions: StudySession[],
  activeTimer: ActiveTimer | null = null,
  now = Date.now(),
): Record<string, number> {
  const daily: Record<string, number> = {};
  for (const session of sessions) {
    for (const [key, seconds] of Object.entries(splitSessionByDay(session))) {
      daily[key] = (daily[key] ?? 0) + seconds;
    }
  }
  const virtualSession: StudySession | null = activeTimer
    ? {
        id: "active-preview",
        startedAt: activeTimer.startedAt,
        endedAt: now,
        durationSeconds: getTimerElapsedSeconds(activeTimer, now),
        source: "stopwatch",
        notes: "",
        segments: getActiveSegments(activeTimer, now),
        createdAt: activeTimer.startedAt,
        updatedAt: now,
      }
    : null;
  if (virtualSession) {
    for (const [key, seconds] of Object.entries(splitSessionByDay(virtualSession))) {
      daily[key] = (daily[key] ?? 0) + seconds;
    }
  }
  return daily;
}

export function computeGrowthStage(seconds: number, thresholds: UserSettings["growthThresholds"]): GrowthStage {
  if (seconds >= thresholds[3]) return 5;
  if (seconds >= thresholds[2]) return 4;
  if (seconds >= thresholds[1]) return 3;
  if (seconds >= thresholds[0]) return 2;
  return 1;
}

export function isChristmasDate(date: Date): boolean {
  return date.getMonth() === 11 && (date.getDate() === 24 || date.getDate() === 25);
}

export function getSeasonForDate(date: Date, mode: UserSettings["seasonMode"]): Season {
  if (mode !== "automatic") return mode;
  if (isChristmasDate(date)) return "winter";
  const month = date.getMonth();
  if (month <= 1 || month === 11) return "winter";
  if (month <= 4) return "spring";
  if (month <= 7) return "summer";
  return "autumn";
}

export function getGardenRadius(totalStudySeconds: number): number {
  const hours = totalStudySeconds / 3600;
  return Math.min(18, 7.5 + Math.sqrt(hours) * 1.25);
}

export function formatDuration(seconds: number, style: "short" | "clock" | "long" = "short"): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (style === "clock") {
    return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
  }
  if (style === "long") {
    const parts: string[] = [];
    if (h) parts.push(`${h} hour${h === 1 ? "" : "s"}`);
    if (m) parts.push(`${m} minute${m === 1 ? "" : "s"}`);
    if (!h && !m) parts.push(`${s} second${s === 1 ? "" : "s"}`);
    return parts.join(" ");
  }
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m`;
  return `${s}s`;
}

export function formatDateLong(key: string): string {
  return format(parseISO(key), "EEEE, d MMMM yyyy");
}

export interface DailyMetric {
  date: string;
  seconds: number;
}

export interface StatisticsResult {
  totalSeconds: number;
  totalDays: number;
  totalTrees: number;
  averagePerDay: number;
  longestSessionSeconds: number;
  completedSessions: number;
  daily: DailyMetric[];
  weekly: { label: string; seconds: number }[];
  monthly: { label: string; seconds: number }[];
  yearly: { year: number; seconds: number; days: number }[];
  consistency: number;
}

export function computeStatistics(
  sessions: StudySession[],
  trees: DailyTree[],
  now = Date.now(),
): StatisticsResult {
  const dailyMap = getDailySeconds(sessions);
  const today = startOfDay(new Date(now));
  const earliest = sessions.length
    ? startOfDay(new Date(Math.min(...sessions.map((s) => s.startedAt))))
    : today;
  const spanDays = Math.max(1, differenceInCalendarDays(today, earliest) + 1);
  const totalSeconds = Object.values(dailyMap).reduce((a, b) => a + b, 0);
  const studiedDays = Object.values(dailyMap).filter((s) => s > 0).length;
  const longestSessionSeconds = sessions.reduce((max, s) => Math.max(max, s.durationSeconds), 0);

  const daily: DailyMetric[] = [];
  for (let i = 29; i >= 0; i--) {
    const key = dateKey(addDays(today, -i));
    daily.push({ date: key, seconds: Math.floor(dailyMap[key] ?? 0) });
  }

  const weekly: { label: string; seconds: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const weekStart = startOfWeek(addDays(today, -i * 7), { weekStartsOn: 1 });
    const weekEnd = addDays(weekStart, 7);
    let sum = 0;
    for (const [key, sec] of Object.entries(dailyMap)) {
      const day = parseISO(key);
      if (day >= weekStart && day < weekEnd) sum += sec;
    }
    weekly.push({ label: format(weekStart, "d MMM"), seconds: Math.floor(sum) });
  }

  const monthly: { label: string; seconds: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const monthStart = startOfMonth(new Date(today.getFullYear(), today.getMonth() - i, 1));
    const monthEnd = startOfMonth(addDays(monthStart, 32));
    let sum = 0;
    for (const [key, sec] of Object.entries(dailyMap)) {
      const day = parseISO(key);
      if (day >= monthStart && day < monthEnd) sum += sec;
    }
    monthly.push({ label: format(monthStart, "MMM yy"), seconds: Math.floor(sum) });
  }

  const yearSet = new Set<number>([today.getFullYear()]);
  for (const key of Object.keys(dailyMap)) yearSet.add(parseISO(key).getFullYear());
  const yearly = [...yearSet].sort((a, b) => a - b).map((year) => {
    let seconds = 0;
    let days = 0;
    for (const [key, sec] of Object.entries(dailyMap)) {
      if (parseISO(key).getFullYear() === year) {
        seconds += sec;
        if (sec > 0) days++;
      }
    }
    return { year, seconds: Math.floor(seconds), days };
  });

  return {
    totalSeconds: Math.floor(totalSeconds),
    totalDays: studiedDays,
    totalTrees: trees.length,
    averagePerDay: Math.floor(totalSeconds / Math.max(1, studiedDays)),
    longestSessionSeconds,
    completedSessions: sessions.length,
    daily,
    weekly,
    monthly,
    yearly,
    consistency: Math.round((studiedDays / spanDays) * 100),
  };
}

export interface HeatmapDay {
  date: string;
  seconds: number;
  level: 0 | 1 | 2 | 3 | 4;
  state: "studied" | "not-studied" | "future" | "active" | "no-data";
}

export interface HeatmapWeek {
  days: (HeatmapDay | null)[];
}

export function buildHeatmapYear(
  year: number,
  dailySeconds: Record<string, number>,
  dailyGoalSeconds: number,
  firstTrackedDate: string | null = null,
  activeDate: string | null = null,
  now = Date.now(),
): HeatmapWeek[] {
  const janFirst = startOfDay(new Date(year, 0, 1));
  const gridStart = startOfWeek(janFirst, { weekStartsOn: 1 });
  const decLast = startOfDay(new Date(year, 11, 31));
  const weeks: HeatmapWeek[] = [];
  let cursor = gridStart;
  const today = startOfDay(new Date(now));
  const firstTracked = firstTrackedDate ? parseISO(firstTrackedDate) : null;

  while (cursor <= decLast) {
    const days: (HeatmapDay | null)[] = [];
    for (let d = 0; d < 7; d++) {
      const day = addDays(cursor, d);
      if (day.getFullYear() !== year) {
        days.push(null);
        continue;
      }
      const key = dateKey(day);
      const seconds = Math.floor(dailySeconds[key] ?? 0);
      const ratio = seconds / Math.max(60, dailyGoalSeconds);
      const level: HeatmapDay["level"] =
        seconds <= 0 ? 0 : ratio < 0.33 ? 1 : ratio < 0.66 ? 2 : ratio < 1 ? 3 : 4;
      const state: HeatmapDay["state"] =
        day > today
          ? "future"
          : seconds > 0
            ? "studied"
            : key === activeDate
              ? "active"
              : firstTracked && day < firstTracked
                ? "no-data"
                : "not-studied";
      days.push({ date: key, seconds, level, state });
    }
    weeks.push({ days });
    cursor = addDays(cursor, 7);
  }
  return weeks;
}
