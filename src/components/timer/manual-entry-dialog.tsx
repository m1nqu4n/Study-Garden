"use client";

import * as React from "react";
import { dateKey } from "@/features/study/domain";
import { useNow } from "@/hooks/use-now";
import { useStudyStore } from "@/stores/study-store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/controls";

export function ManualEntryDialog({
  open,
  onOpenChange,
  initialDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialDate?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? <ManualEntryForm key={initialDate ?? "today"} initialDate={initialDate} onOpenChange={onOpenChange} /> : null}
    </Dialog>
  );
}

function ManualEntryForm({
  onOpenChange,
  initialDate,
}: {
  onOpenChange: (open: boolean) => void;
  initialDate?: string;
}) {
  const addManual = useStudyStore((s) => s.addManual);
  const [date, setDate] = React.useState(initialDate ?? "");
  const [mode, setMode] = React.useState("duration");
  const [minutes, setMinutes] = React.useState("30");
  const [startTime, setStartTime] = React.useState("09:00");
  const [endTime, setEndTime] = React.useState("10:00");
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const now = useNow();
  const maxDate = now ? dateKey(now) : undefined;
  const effectiveDate = date || maxDate || "";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (mode === "duration") {
        const durationSeconds = Math.round(Number(minutes) * 60);
        if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
          throw new Error("Enter a duration greater than 0 minutes");
        }
        await addManual({ date: effectiveDate, durationSeconds, notes });
      } else {
        const [sh, sm] = startTime.split(":").map(Number);
        const [eh, em] = endTime.split(":").map(Number);
        if ([sh, sm, eh, em].some((v) => !Number.isFinite(v))) {
          throw new Error("Enter valid start and end times");
        }
        const [y, m, d] = effectiveDate.split("-").map(Number);
        const startedAt = new Date(y, m - 1, d, sh, sm, 0).getTime();
        const endedAt = new Date(y, m - 1, d, eh, em, 0).getTime();
        await addManual({ date: effectiveDate, startedAt, endedAt, notes });
      }
      setNotes("");
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save session");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogContent title="Add study time" description="Manual entries grow the tree for their calendar date.">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="manual-date">Date</Label>
            <Input
              id="manual-date"
              type="date"
              value={effectiveDate}
              max={maxDate}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <Tabs value={mode} onValueChange={setMode}>
            <TabsList className="w-full">
              <TabsTrigger value="duration" className="flex-1">Duration</TabsTrigger>
              <TabsTrigger value="range" className="flex-1">Start / End</TabsTrigger>
            </TabsList>
            <TabsContent value="duration" className="mt-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="manual-minutes">Minutes studied</Label>
                <Input
                  id="manual-minutes"
                  type="number"
                  min={1}
                  step={1}
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  required
                />
              </div>
            </TabsContent>
            <TabsContent value="range" className="mt-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="manual-start">Start</Label>
                  <Input id="manual-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="manual-end">End</Label>
                  <Input id="manual-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="manual-notes">Notes (optional)</Label>
            <Textarea
              id="manual-notes"
              placeholder="What did you work on?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {error ? <p role="alert" className="text-xs text-[#c46a5a]">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save session"}</Button>
          </div>
        </form>
    </DialogContent>
  );
}
