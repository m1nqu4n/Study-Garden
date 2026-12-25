"use client";

import * as React from "react";
import { startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  buildHeatmapYear,
  dateKey,
  formatDateLong,
  formatDuration,
  getDailySeconds,
} from "@/features/study/domain";
import { useNow } from "@/hooks/use-now";
import { useStudyStore } from "@/stores/study-store";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DayDetailDialog } from "./day-detail-dialog";

const LEVEL_COLORS = [
  "#eee8db",
  "#cfe3c4",
  "#a8cf9a",
  "#7fb477",
  "#5b945e",
];

export function CalendarView() {
  const now = useNow();
  const sessions = useStudyStore((s) => s.sessions);
  const activeTimer = useStudyStore((s) => s.activeTimer);
  const settings = useStudyStore((s) => s.settings);
  const [year, setYear] = React.useState<number | null>(null);
  const [hovered, setHovered] = React.useState<{ date: string; seconds: number; state: string; x: number; y: number } | null>(null);
  const [selectedDate, setSelectedDate] = React.useState<string | null>(null);

  const currentYear = now ? new Date(now).getFullYear() : 2026;
  const displayYear = year ?? currentYear;
  const daily = React.useMemo(
    () => (now ? getDailySeconds(sessions, activeTimer, now) : {}),
    [sessions, activeTimer, now],
  );
  const firstTracked = sessions.length ? dateKey(Math.min(...sessions.map((s) => s.startedAt))) : null;
  const activeDate = activeTimer ? (now ? dateKey(now) : null) : null;
  const weeks = React.useMemo(
    () => (now ? buildHeatmapYear(displayYear, daily, settings.dailyGoalSeconds, firstTracked, activeDate, now) : []),
    [now, displayYear, daily, settings.dailyGoalSeconds, firstTracked, activeDate],
  );

  const monthLabels = React.useMemo(() => {
    if (!weeks.length) return [];
    const labels: { index: number; label: string }[] = [];
    const gridStart = startOfWeek(new Date(displayYear, 0, 1), { weekStartsOn: 1 });
    for (let m = 0; m < 12; m++) {
      const first = new Date(displayYear, m, 1);
      const diff = Math.round((first.getTime() - gridStart.getTime()) / (7 * 24 * 3600 * 1000));
      const index = weeks.findIndex((w) => w.days.some((d) => d && d.date === dateKey(first)));
      if (index >= 0) labels.push({ index: Math.max(0, index), label: first.toLocaleString("en", { month: "short" }) });
      else if (diff >= 0 && diff < weeks.length) labels.push({ index: diff, label: first.toLocaleString("en", { month: "short" }) });
    }
    return labels;
  }, [weeks, displayYear]);

  const studiedThisYear = weeks.reduce(
    (sum, w) => sum + w.days.reduce((s, d) => s + (d && d.seconds > 0 ? 1 : 0), 0),
    0,
  );
  const secondsThisYear = weeks.reduce(
    (sum, w) => sum + w.days.reduce((s, d) => s + (d?.seconds ?? 0), 0),
    0,
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-4 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Calendar</h1>
          <p className="text-sm text-muted-foreground">
            {studiedThisYear} study days · {formatDuration(secondsThisYear)} in {displayYear}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Previous year" onClick={() => setYear(displayYear - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-14 text-center text-sm font-semibold">{displayYear}</span>
          <Button variant="outline" size="icon" aria-label="Next year" onClick={() => setYear(displayYear + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setYear(null)}>Today</Button>
        </div>
      </div>

      <Card className="overflow-x-auto p-4 md:p-6">
        <div className="min-w-[720px]">
          <div className="mb-2 flex gap-1 pl-8 text-[10px] text-muted-foreground">
            <div className="relative h-4 flex-1">
              {monthLabels.map((m) => (
                <span
                  key={m.label}
                  className="absolute top-0 whitespace-nowrap"
                  style={{ left: `${(m.index / Math.max(1, weeks.length)) * 100}%` }}
                >
                  {m.label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex gap-1">
            <div className="mr-1 flex w-6 flex-col justify-between pt-0.5 text-[10px] text-muted-foreground">
              <span>Mon</span><span>Wed</span><span>Fri</span>
            </div>
            <div className="flex flex-1 gap-[3px]">
              {weeks.map((week, wi) => (
                <div key={wi} className="flex flex-1 flex-col gap-[3px]">
                  {week.days.map((day, di) => {
                    if (!day) return <div key={di} className="aspect-square" />;
                    const isSelected = selectedDate === day.date;
                    const style = { backgroundColor: LEVEL_COLORS[day.level] };
                    const extra =
                      day.state === "future"
                        ? "opacity-35"
                        : day.state === "active"
                          ? "ring-2 ring-[#d6a85f]"
                          : day.state === "no-data"
                            ? "opacity-55"
                            : "";
                    return (
                      <button
                        key={day.date}
                        type="button"
                        aria-label={`${formatDateLong(day.date)}: ${formatDuration(day.seconds)}`}
                        onClick={() => setSelectedDate(day.date)}
                        onMouseEnter={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHovered({ date: day.date, seconds: day.seconds, state: day.state, x: rect.left, y: rect.top });
                        }}
                        onMouseLeave={() => setHovered(null)}
                        className={`aspect-square w-full rounded-[4px] border border-black/[0.03] transition hover:scale-125 hover:ring-1 hover:ring-primary cursor-pointer ${extra} ${
                          isSelected ? "ring-2 ring-[#6f906f]" : ""
                        }`}
                        style={style}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted-foreground">
            <span>Days without study stay natural — no penalties, no withered trees.</span>
            <div className="flex items-center gap-1.5">
              <span>Less</span>
              {LEVEL_COLORS.map((c) => (
                <span key={c} className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: c }} />
              ))}
              <span>More</span>
            </div>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold">Monthly rhythm</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 12 }, (_, m) => {
            const monthWeeks = weeks.filter((w) => w.days.some((d) => d && new Date(`${d.date}T12:00:00`).getMonth() === m));
            const seconds = monthWeeks.reduce((sum, w) => sum + w.days.reduce((s, d) => s + (d?.seconds ?? 0), 0), 0);
            const days = monthWeeks.reduce((sum, w) => sum + w.days.filter((d) => d && d.seconds > 0).length, 0);
            const name = new Date(displayYear, m, 1).toLocaleString("en", { month: "long" });
            const ratio = Math.min(1, seconds / Math.max(1, settings.dailyGoalSeconds * 20));
            return (
              <div key={m} className="rounded-2xl bg-secondary/45 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{name}</span>
                  <span className="text-muted-foreground">{days}d</span>
                </div>
                <p className="mt-1 text-sm font-semibold tabular-nums">{formatDuration(seconds)}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background/70">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(ratio * 100)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {hovered ? (
        <div
          className="pointer-events-none fixed z-50 rounded-xl border border-border bg-card px-3 py-2 text-xs soft-shadow"
          style={{ left: hovered.x, top: hovered.y - 56 }}
        >
          <p className="font-semibold">{formatDateLong(hovered.date)}</p>
          <p className="text-muted-foreground">
            {formatDuration(hovered.seconds)} · {hovered.state.replace("-", " ")}
          </p>
        </div>
      ) : null}

      <DayDetailDialog
        date={selectedDate}
        open={!!selectedDate}
        onOpenChange={(v) => !v && setSelectedDate(null)}
      />
    </div>
  );
}
