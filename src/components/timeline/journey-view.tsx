"use client";

import * as React from "react";
import Link from "next/link";
import gsap from "gsap";
import { ArrowUpRight, Flag, RotateCcw, Sprout } from "lucide-react";
import {
  SPECIES_LABELS,
  STAGE_LABELS,
  formatDateLong,
  formatDuration,
} from "@/features/study/domain";
import { SPECIES_COLORS } from "@/components/garden/palette";
import { useStudyStore } from "@/stores/study-store";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Input, Label } from "@/components/ui/field";
import { DayDetailDialog } from "@/components/calendar/day-detail-dialog";
import { ConfirmDialog } from "@/components/timer/session-dialogs";

const MILESTONE_LABELS: Record<string, string> = {
  first_tree: "First tree planted",
  first_hour: "First hour studied",
  ten_trees: "Ten trees in the garden",
  ten_hours: "Ten hours of learning",
  hundred_hours: "One hundred hours of learning",
};

export function JourneyView() {
  const trees = useStudyStore((s) => s.trees);
  const milestones = useStudyStore((s) => s.milestones);
  const resetMilestones = useStudyStore((s) => s.resetMilestones);
  const [confirmReset, setConfirmReset] = React.useState(false);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [minMinutes, setMinMinutes] = React.useState("0");
  const [stage, setStage] = React.useState("all");
  const [selectedDate, setSelectedDate] = React.useState<string | null>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  const filtered = React.useMemo(() => {
    const minSeconds = Math.max(0, Number(minMinutes) || 0) * 60;
    return [...trees]
      .filter((t) => (!from || t.date >= from) && (!to || t.date <= to))
      .filter((t) => t.totalDurationSeconds >= minSeconds)
      .filter((t) => stage === "all" || String(t.growthStage) === stage)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [trees, from, to, minMinutes, stage]);

  React.useEffect(() => {
    if (!listRef.current || !filtered.length) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        "[data-journey-item]",
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.3, stagger: 0.03, ease: "power2.out" },
      );
    }, listRef);
    return () => ctx.revert();
  }, [filtered.length, from, to, minMinutes, stage]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-semibold">Journey</h1>
        <p className="text-sm text-muted-foreground">
          Every tree marks a day you showed up. {trees.length} days so far.
        </p>
      </div>

      {milestones.length ? (
        <Card className="p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Flag className="h-4 w-4 text-[#c8a05a]" /> Milestones
            </div>
            <Button size="sm" variant="destructive" onClick={() => setConfirmReset(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset milestones
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {milestones.map((m) => (
              <Badge key={m.id} variant="accent">
                {MILESTONE_LABELS[m.type] ?? m.type}
              </Badge>
            ))}
          </div>
        </Card>
      ) : null}

      <Card className="p-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="journey-from">From date</Label>
            <Input id="journey-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="journey-to">To date</Label>
            <Input id="journey-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="journey-min">Min minutes</Label>
            <Input id="journey-min" type="number" min={0} value={minMinutes} onChange={(e) => setMinMinutes(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="journey-stage">Growth stage</Label>
            <select
              id="journey-stage"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className="h-10 rounded-xl border border-input bg-background/70 px-3 text-sm outline-none focus:border-primary"
            >
              <option value="all">All stages</option>
              {[1, 2, 3, 4, 5].map((s) => (
                <option key={s} value={s}>{s} · {STAGE_LABELS[s as 1 | 2 | 3 | 4 | 5]}</option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      <div ref={listRef} className="relative flex flex-col gap-3 pl-6 before:absolute before:bottom-2 before:left-2 before:top-2 before:w-px before:bg-border">
        {filtered.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            No days match these filters. Start a session to plant your first tree.
          </Card>
        ) : (
          filtered.map((tree) => (
            <Card key={tree.id} data-journey-item className="relative p-4">
              <span
                className="absolute -left-[22px] top-6 h-3 w-3 rounded-full border-2 border-background"
                style={{ backgroundColor: SPECIES_COLORS[tree.species].leaf }}
              />
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Sprout className="h-4 w-4 text-[#6f906f]" />
                    <h2 className="text-sm font-semibold">{formatDateLong(tree.date)}</h2>
                    <Badge variant="accent">{STAGE_LABELS[tree.growthStage]}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {SPECIES_LABELS[tree.species]} · {formatDuration(tree.totalDurationSeconds, "long")}
                  </p>
                  {tree.notes ? <p className="mt-2 text-xs italic text-secondary-foreground">“{tree.notes}”</p> : null}
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => setSelectedDate(tree.date)}>Inspect</Button>
                  <Button size="sm" variant="ghost" asChild>
                    <Link href={`/?date=${tree.date}`}>
                      Garden <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      <DayDetailDialog
        date={selectedDate}
        open={!!selectedDate}
        onOpenChange={(v) => !v && setSelectedDate(null)}
      />

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset milestones?"
        description="Are you sure you want to clear all achieved milestones? Cleared milestones will not reappear; unearned milestones can still unlock."
        confirmLabel="Reset milestones"
        destructive
        onConfirm={resetMilestones}
      />
    </div>
  );
}
