"use client";

import * as React from "react";
import { format } from "date-fns";
import { Pencil, Trash2, X } from "lucide-react";
import type { DailyTree, StudySession } from "@/types";
import {
  SPECIES_LABELS,
  STAGE_LABELS,
  formatDateLong,
  formatDuration,
} from "@/features/study/domain";
import { getSessionsForDate } from "@/features/study/study-service";
import { useStudyStore, useGardenUiStore } from "@/stores/study-store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/field";
import { ConfirmDialog, SessionEditDialog, sessionLocalTime } from "@/components/timer/session-dialogs";

export function TreeDetailPanel({ tree }: { tree: DailyTree }) {
  const sessions = useStudyStore((s) => s.sessions);
  const removeSession = useStudyStore((s) => s.removeSession);
  const saveTreeNotes = useStudyStore((s) => s.saveTreeNotes);
  const selectTree = useGardenUiStore((s) => s.selectTree);
  const [notes, setNotes] = React.useState(tree.notes);
  const [editing, setEditing] = React.useState<StudySession | null>(null);
  const [deleting, setDeleting] = React.useState<StudySession | null>(null);

  const daySessions = getSessionsForDate(sessions, tree.date);
  const hourBuckets = React.useMemo(() => {
    const buckets = Array.from({ length: 24 }, () => 0);
    for (const s of daySessions) {
      const segments = s.segments?.length ? s.segments : [{ start: s.startedAt, end: s.endedAt }];
      for (const seg of segments) {
        let cursor = new Date(seg.start);
        while (cursor.getTime() < seg.end) {
          const hourEnd = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), cursor.getHours() + 1).getTime();
          const slice = (Math.min(seg.end, hourEnd) - cursor.getTime()) / 1000;
          if (cursor.getHours() < 24 && slice > 0) buckets[cursor.getHours()] += slice;
          cursor = new Date(hourEnd);
        }
      }
    }
    return buckets;
  }, [daySessions]);
  const maxBucket = Math.max(1, ...hourBuckets);

  return (
    <aside className="pointer-events-auto flex h-full w-full flex-col gap-4 overflow-y-auto rounded-3xl border border-border bg-card/95 p-5 soft-shadow">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Tree details</p>
          <h2 className="mt-0.5 text-lg font-semibold">{formatDateLong(tree.date)}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge>{SPECIES_LABELS[tree.species]}</Badge>
            <Badge variant="accent">Stage {tree.growthStage} · {STAGE_LABELS[tree.growthStage]}</Badge>
          </div>
        </div>
        <Button variant="ghost" size="icon" aria-label="Close tree details" onClick={() => selectTree(null)}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="rounded-2xl bg-secondary/60 p-3 text-center">
        <p className="text-2xl font-semibold tabular-nums">{formatDuration(tree.totalDurationSeconds, "long")}</p>
        <p className="text-[11px] text-muted-foreground">Total study time this day</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="tree-notes" className="text-xs font-medium text-secondary-foreground">Day notes</label>
        <textarea
          id="tree-notes"
          value={notes}
          placeholder="A note for this day in your garden..."
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => {
            if (notes !== tree.notes) void saveTreeNotes(tree.date, notes);
          }}
          className="min-h-16 w-full rounded-xl border border-input bg-background/70 p-3 text-xs outline-none focus:border-primary"
        />
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold">Time distribution</p>
        <div className="flex h-12 items-end gap-0.5 rounded-xl bg-secondary/40 px-2 pb-1">
          {hourBuckets.map((sec, hour) => (
            <div
              key={hour}
              title={`${String(hour).padStart(2, "0")}:00 · ${formatDuration(sec)}`}
              className="flex-1 rounded-t-sm bg-primary/80"
              style={{ height: `${Math.max(sec > 0 ? 10 : 2, (sec / maxBucket) * 100)}%` }}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
          <span>00:00</span><span>12:00</span><span>23:00</span>
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold">Sessions ({daySessions.length})</p>
        <div className="flex flex-col gap-2">
          {daySessions.length === 0 ? (
            <p className="rounded-xl bg-secondary/40 p-3 text-xs text-muted-foreground">No sessions recorded.</p>
          ) : (
            daySessions.map((session) => (
              <div key={session.id} className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-background/50 px-3 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold">{format(new Date(session.startedAt), "HH:mm")}</span>
                    <Badge variant={session.source === "manual" ? "accent" : "secondary"}>
                      {session.source === "manual" ? "Manual" : "Stopwatch"}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {formatDuration(session.durationSeconds)} · {session.notes || sessionLocalTime(session)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="icon" aria-label="Edit session" onClick={() => setEditing(session)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Delete session" onClick={() => setDeleting(session)}>
                    <Trash2 className="h-3.5 w-3.5 text-[#c47b6b]" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <SessionEditDialog session={editing} open={!!editing} onOpenChange={(v) => !v && setEditing(null)} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(v) => !v && setDeleting(null)}
        title="Delete study session?"
        description="Tree growth will be recalculated. If no study time remains for this day, its tree disappears."
        confirmLabel="Delete session"
        destructive
        onConfirm={async () => {
          if (deleting) await removeSession(deleting.id);
        }}
      />
    </aside>
  );
}
