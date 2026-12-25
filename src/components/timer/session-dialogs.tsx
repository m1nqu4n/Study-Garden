"use client";

import * as React from "react";
import { format } from "date-fns";
import type { StudySession } from "@/types";
import { useStudyStore } from "@/stores/study-store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/field";

export function SessionEditDialog({
  session,
  open,
  onOpenChange,
}: {
  session: StudySession | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open && !!session} onOpenChange={onOpenChange}>
      {open && session ? (
        <SessionEditContent key={session.id} session={session} onOpenChange={onOpenChange} />
      ) : null}
    </Dialog>
  );
}

function SessionEditContent({
  session,
  onOpenChange,
}: {
  session: StudySession;
  onOpenChange: (open: boolean) => void;
}) {
  const editSession = useStudyStore((s) => s.editSession);
  const [notes, setNotes] = React.useState(session.notes);
  const [minutes, setMinutes] = React.useState(String(Math.round(session.durationSeconds / 60)));
  const [start, setStart] = React.useState(format(new Date(session.startedAt), "yyyy-MM-dd'T'HH:mm"));
  const [end, setEnd] = React.useState(format(new Date(session.endedAt), "yyyy-MM-dd'T'HH:mm"));
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await editSession(session.id, {
        notes,
        ...(session.source === "manual"
          ? {
              startedAt: new Date(start).getTime(),
              endedAt: new Date(end).getTime(),
              durationSeconds: Math.round(Number(minutes) * 60),
            }
          : {}),
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update session");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogContent
        title="Edit session"
        description={session.source === "manual" ? "Adjust manual entry time and notes." : "Adjust notes for this stopwatch session."}
      >
        <form onSubmit={submit} className="flex flex-col gap-4">
          {session.source === "manual" ? (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-minutes">Duration (minutes)</Label>
                <Input
                  id="edit-minutes"
                  type="number"
                  min={1}
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="edit-start">Start</Label>
                  <Input id="edit-start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="edit-end">End</Label>
                  <Input id="edit-end" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} required />
                </div>
              </div>
            </>
          ) : (
            <p className="rounded-xl bg-secondary/70 px-3 py-2 text-xs text-muted-foreground">
              Stopwatch timestamps are preserved. You can update notes; delete the session if the recorded time is wrong.
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-notes">Notes</Label>
            <Textarea id="edit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {error ? <p role="alert" className="text-xs text-[#c46a5a]">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save changes"}</Button>
          </div>
        </form>
    </DialogContent>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}) {
  const [busy, setBusy] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description}>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            type="button"
            variant={destructive ? "destructive" : "default"}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                onOpenChange(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Working..." : confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function sessionLocalTime(session: StudySession): string {
  return format(new Date(session.startedAt), "HH:mm");
}
