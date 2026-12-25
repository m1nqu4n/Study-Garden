"use client";

import * as React from "react";
import { Pause, Play, RotateCcw, Square, Timer } from "lucide-react";
import {
  dateKey,
  formatDuration,
  getDailySeconds,
  getTimerElapsedSeconds,
} from "@/features/study/domain";
import { useNow } from "@/hooks/use-now";
import { audioEngine } from "@/lib/audio/audio-engine";
import { useStudyStore } from "@/stores/study-store";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/timer/session-dialogs";

export function StudyTimer() {
  const timerId = useStudyStore((s) => s.activeTimer?.id);
  return <StudyTimerContent key={timerId ?? "idle"} />;
}

function StudyTimerContent() {
  const activeTimer = useStudyStore((s) => s.activeTimer);
  const sessions = useStudyStore((s) => s.sessions);
  const settings = useStudyStore((s) => s.settings);
  const startOrResume = useStudyStore((s) => s.startOrResume);
  const pause = useStudyStore((s) => s.pause);
  const resume = useStudyStore((s) => s.resume);
  const stop = useStudyStore((s) => s.stop);
  const reset = useStudyStore((s) => s.reset);
  const setNotes = useStudyStore((s) => s.setNotes);
  const markWarning = useStudyStore((s) => s.markWarning);
  const tick = useStudyStore((s) => s.tick);

  const now = useNow();
  const [resetOpen, setResetOpen] = React.useState(false);
  const [notes, setLocalNotes] = React.useState(activeTimer?.notes ?? "");
  const [dismissWarning, setDismissWarning] = React.useState(false);

  const timerStatus = activeTimer?.status;
  React.useEffect(() => {
    if (timerStatus !== "running") return;
    const id = window.setInterval(() => void tick(), 3000);
    return () => window.clearInterval(id);
  }, [timerStatus, tick]);

  const elapsed = now ? getTimerElapsedSeconds(activeTimer, now) : 0;
  const today = now ? dateKey(now) : "";
  const todaySeconds = now && today ? Math.floor(getDailySeconds(sessions, activeTimer, now)[today] ?? 0) : 0;
  const goalRatio = Math.min(1, todaySeconds / Math.max(60, settings.dailyGoalSeconds));
  const showWarning =
    !!now &&
    activeTimer?.status === "running" &&
    !dismissWarning &&
    elapsed >= settings.inactivityWarningSeconds &&
    (activeTimer.lastWarningAt === null || now - activeTimer.lastWarningAt > settings.inactivityWarningSeconds);

  return (
    <Card className="w-full p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-secondary-foreground">
          <Timer className="h-4 w-4 text-[#6f906f]" />
          Study timer
        </div>
        {activeTimer ? (
          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-[#4c6b50]">
            {activeTimer.status === "running" ? "Running" : "Paused"}
          </span>
        ) : null}
      </div>

      <p className="mt-2 text-center font-mono text-4xl font-semibold tracking-tight tabular-nums">
        {formatDuration(elapsed, "clock")}
      </p>

      <div className="mt-3">
        <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
          <span>Today: {formatDuration(todaySeconds)}</span>
          <span>Goal: {formatDuration(settings.dailyGoalSeconds)}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500"
            style={{ width: `${Math.round(goalRatio * 100)}%` }}
          />
        </div>
      </div>

      {showWarning ? (
        <div className="mt-3 rounded-xl border border-[#e6cba0] bg-[#fbf0dc] px-3 py-2 text-xs text-[#7a6135]">
          <p>Long session detected. Your time is safe — pause or review it when ready.</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="outline" onClick={() => void pause()}>Pause</Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setDismissWarning(true);
                void markWarning();
              }}
            >
              Keep going
            </Button>
          </div>
        </div>
      ) : null}

      {activeTimer ? (
        <div className="mt-3 flex flex-col gap-1.5">
          <label htmlFor="timer-notes" className="text-[11px] text-muted-foreground">Session notes</label>
          <input
            id="timer-notes"
            value={notes}
            placeholder="What are you studying?"
            onChange={(e) => {
              setLocalNotes(e.target.value);
              void setNotes(e.target.value);
            }}
            className="h-9 rounded-xl border border-input bg-background/70 px-3 text-xs outline-none focus:border-primary"
          />
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {!activeTimer ? (
          <Button
            className="flex-1"
            onClick={() => {
              audioEngine.playSfx("plant");
              void startOrResume();
            }}
          >
            <Play className="h-4 w-4" /> Start studying
          </Button>
        ) : activeTimer.status === "running" ? (
          <>
            <Button className="flex-1" variant="secondary" onClick={() => void pause()}>
              <Pause className="h-4 w-4" /> Pause
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                audioEngine.playSfx("done");
                void stop(notes);
              }}
            >
              <Square className="h-3.5 w-3.5" /> Finish
            </Button>
          </>
        ) : (
          <>
            <Button className="flex-1" onClick={() => void resume()}>
              <Play className="h-4 w-4" /> Resume
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                audioEngine.playSfx("done");
                void stop(notes);
              }}
            >
              <Square className="h-3.5 w-3.5" /> Finish
            </Button>
          </>
        )}
        {activeTimer ? (
          <Button variant="ghost" size="icon" aria-label="Reset timer" onClick={() => setResetOpen(true)}>
            <RotateCcw className="h-4 w-4" />
          </Button>
        ) : null}
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset current session?"
        description="This discards the running time without saving a study session. Tree growth from this active session will be removed."
        confirmLabel="Discard session"
        destructive
        onConfirm={async () => {
          setDismissWarning(false);
          await reset();
        }}
      />
    </Card>
  );
}
