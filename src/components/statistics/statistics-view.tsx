"use client";

import * as React from "react";
import {
  computeStatistics,
  formatDuration,
  type StatisticsResult,
} from "@/features/study/domain";
import { useNow } from "@/hooks/use-now";
import { useStudyStore } from "@/stores/study-store";
import { Card } from "@/components/ui/card";

type BarData = { label: string; seconds: number };

function BarChart({
  title,
  data,
  height = 110,
}: {
  title: string;
  data: BarData[];
  height?: number;
}) {
  const max = Math.max(60, ...data.map((d) => d.seconds));
  return (
    <Card className="p-5">
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      <div className="flex items-end gap-1" style={{ height }}>
        {data.map((d, i) => (
          <div key={`${d.label}-${i}`} className="group flex h-full flex-1 flex-col justify-end">
            <div
              title={`${d.label}: ${formatDuration(d.seconds)}`}
              className="w-full rounded-t-md bg-primary/80 transition group-hover:bg-primary"
              style={{ height: `${Math.max(d.seconds > 0 ? 4 : 2, (d.seconds / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
        <span>{data[0]?.label}</span>
        <span>{data[Math.floor(data.length / 2)]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </Card>
  );
}

function StatisticsContent({ stats }: { stats: StatisticsResult }) {
  const metrics = [
    { label: "Total study time", value: formatDuration(stats.totalSeconds, "long") },
    { label: "Study days", value: String(stats.totalDays) },
    { label: "Trees grown", value: String(stats.totalTrees) },
    { label: "Average per study day", value: formatDuration(stats.averagePerDay) },
    { label: "Longest session", value: formatDuration(stats.longestSessionSeconds) },
    { label: "Completed sessions", value: String(stats.completedSessions) },
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {metrics.map((m) => (
          <Card key={m.label} className="p-4">
            <p className="text-[11px] text-muted-foreground">{m.label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{m.value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <BarChart title="Daily · last 30 days" data={stats.daily.map((d) => ({ label: d.date.slice(5), seconds: d.seconds }))} />
        <BarChart title="Weekly · last 12 weeks" data={stats.weekly} />
        <BarChart title="Monthly · last 12 months" data={stats.monthly} />
        <Card className="flex flex-col justify-between p-5">
          <div>
            <h2 className="text-sm font-semibold">Study consistency</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Share of days with study time since your first session. Missed days never hurt your garden.
            </p>
          </div>
          <div className="my-4 flex items-center gap-4">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-8 border-primary/25">
              <div
                className="absolute inset-[-8px] rounded-full border-8 border-primary"
                style={{ clipPath: `inset(0 ${100 - stats.consistency}% 0 0)` }}
              />
              <span className="text-lg font-semibold tabular-nums">{stats.consistency}%</span>
            </div>
            <div className="text-xs text-secondary-foreground">
              <p className="font-semibold">{stats.totalDays} study days</p>
              <p className="mt-1 text-muted-foreground">{stats.completedSessions} sessions recorded</p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Yearly overview</h2>
          <span className="text-xs text-muted-foreground">{stats.consistency}% consistency since first session</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.yearly.map((y) => (
            <div key={y.year} className="rounded-2xl bg-secondary/50 p-3">
              <p className="text-xs font-medium">{y.year}</p>
              <p className="mt-1 text-base font-semibold tabular-nums">{formatDuration(y.seconds)}</p>
              <p className="text-[11px] text-muted-foreground">{y.days} study days</p>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}

export function StatisticsView() {
  const now = useNow();
  const sessions = useStudyStore((s) => s.sessions);
  const trees = useStudyStore((s) => s.trees);
  const stats = React.useMemo(() => (now ? computeStatistics(sessions, trees, now) : null), [sessions, trees, now]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-semibold">Statistics</h1>
        <p className="text-sm text-muted-foreground">Derived directly from your recorded study sessions.</p>
      </div>
      {stats ? <StatisticsContent stats={stats} /> : <p className="text-sm text-muted-foreground">Loading your statistics...</p>}
    </div>
  );
}
