"use client";

import * as React from "react";
import { format } from "date-fns";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { DailyTree, StudySession } from "@/types";
import {
  SPECIES_LABELS,
  STAGE_LABELS,
  formatDateLong,
  formatDuration,
} from "@/features/study/domain";
import { getSessionsForDate } from "@/features/study/study-service";
import { useStudyStore } from "@/stores/study-store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/field";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ConfirmDialog, SessionEditDialog, sessionLocalTime } from "@/components/timer/session-dialogs";
import { ManualEntryDialog } from "@/components/timer/manual-entry-dialog";

export function DayDetailDialog({
  date,
  open,
  onOpenChange,
}: {
  date: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return date ? <DayDetailContent key={date} date={date} open={open} onOpenChange={onOpenChange} /> : null;
}

function DayDetailContent({
  date,
  open,
  onOpenChange,
}: {
  date: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const sessions = useStudyStore((s) => s.sessions);
  const trees = useStudyStore((s) => s.trees);
  const removeSession = useStudyStore((s) => s.removeSession);
  const saveTreeNotes = useStudyStore((s) => s.saveTreeNotes);
  const [editing, setEditing] = React.useState<StudySession | null>(null);
  const [deleting, setDeleting] = React.useState<StudySession | null>(null);
  const [manualOpen, setManualOpen] = React.useState(false);

  const tree: DailyTree | undefined = trees.find((t) => t.date === date);
  const daySessions = getSessionsForDate(sessions, date);
  const [notes, setNotes] = React.useState(tree?.notes ?? "");

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent title={formatDateLong(date)} description="Study sessions and tree for this day.">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-secondary/60 p-3">
            <div>
              <p className="text-xl font-semibold tabular-nums">{formatDuration(tree?.totalDurationSeconds ?? 0, "long")}</p>
              <p className="text-[11px] text-muted-foreground">
                {tree ? `${SPECIES_LABELS[tree.species]} · ${STAGE_LABELS[tree.growthStage]}` : "No tree for this day"}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setManualOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add time
            </Button>
          </div>

          <div className="mt-4 flex flex-col gap-1.5">
            <label htmlFor="day-notes" className="text-xs font-medium text-secondary-foreground">Day notes</label>
            <textarea
              id="day-notes"
              value={notes}
              disabled={!tree}
              placeholder={tree ? "Write a note for this tree..." : "Study on this day to grow a tree and add notes"}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => {
                if (tree && notes !== tree.notes) void saveTreeNotes(date, notes);
              }}
              className="min-h-14 w-full rounded-xl border border-input bg-background/70 p-2.5 text-xs outline-none focus:border-primary disabled:opacity-50"
            />
          </div>

          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold">Sessions ({daySessions.length})</p>
            <div className="flex max-h-52 flex-col gap-2 overflow-y-auto">
              {daySessions.length === 0 ? (
                <p className="rounded-xl bg-secondary/40 p-3 text-xs text-muted-foreground">No study recorded.</p>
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
        </DialogContent>
      </Dialog>

      <ManualEntryDialog open={manualOpen} onOpenChange={setManualOpen} initialDate={date} />
      <SessionEditDialog session={editing} open={!!editing} onOpenChange={(v) => !v && setEditing(null)} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(v) => !v && setDeleting(null)}
        title="Delete study session?"
        description="Tree growth will be recalculated for the affected day."
        confirmLabel="Delete session"
        destructive
        onConfirm={async () => {
          if (deleting) await removeSession(deleting.id);
        }}
      />
    </>
  );
}
