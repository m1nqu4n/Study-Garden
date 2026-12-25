"use client";

import * as React from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import type { AmbientType, Season, ThemeName, UserSettings } from "@/types";
import { DEFAULT_SETTINGS, DEFAULT_THRESHOLDS, formatDuration } from "@/features/study/domain";
import { backupSchema, type BackupPayload } from "@/lib/validation/backup";
import { buildBackup, restoreBackup } from "@/features/study/study-service";
import { useNow } from "@/hooks/use-now";
import { useGardenUiStore, useStudyStore } from "@/stores/study-store";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Separator } from "@/components/ui/field";
import { Slider, Switch } from "@/components/ui/controls";
import { ConfirmDialog } from "@/components/timer/session-dialogs";

function SettingRow({
  title,
  description,
  control,
}: {
  title: string;
  description?: string;
  control: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">{control}</div>
    </div>
  );
}

export function SettingsView() {
  const now = useNow();
  const settings = useStudyStore((s) => s.settings);
  const sessions = useStudyStore((s) => s.sessions);
  const trees = useStudyStore((s) => s.trees);
  const activeTimer = useStudyStore((s) => s.activeTimer);
  const milestones = useStudyStore((s) => s.milestones);
  const saveSettings = useStudyStore((s) => s.saveSettings);
  const applySnapshot = useStudyStore((s) => s.applySnapshot);
  const resetGarden = useStudyStore((s) => s.resetGarden);

  const [thresholds, setThresholds] = React.useState<string[]>(
    settings.growthThresholds.map((s) => String(Math.round(s / 60))),
  );
  const [goalMinutes, setGoalMinutes] = React.useState(String(Math.round(settings.dailyGoalSeconds / 60)));
  const [warningMinutes, setWarningMinutes] = React.useState(String(Math.round(settings.inactivityWarningSeconds / 60)));
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = React.useState<BackupPayload | null>(null);
  const [confirmResetGarden, setConfirmResetGarden] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const timezone = React.useMemo(
    () => (typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "Local"),
    [],
  );

  const apply = async (patch: Partial<UserSettings>, message?: string) => {
    setError(null);
    try {
      await saveSettings(patch);
      if (message) {
        setNotice(message);
        window.setTimeout(() => setNotice(null), 3000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings");
    }
  };

  const saveNumericSettings = async () => {
    const goal = Number(goalMinutes) * 60;
    const warning = Number(warningMinutes) * 60;
    const mins = thresholds.map(Number);
    if (!Number.isFinite(goal) || goal <= 0 || !Number.isFinite(warning) || warning <= 0) {
      setError("Goal and warning must be positive numbers");
      return;
    }
    if (mins.some((m) => !Number.isFinite(m) || m <= 0) ||
        !(mins[0] < mins[1] && mins[1] < mins[2] && mins[2] < mins[3])) {
      setError("Growth thresholds must be positive and strictly increasing");
      return;
    }
    await apply(
      {
        dailyGoalSeconds: Math.round(goal),
        inactivityWarningSeconds: Math.round(warning),
        growthThresholds: mins.map((m) => Math.round(m * 60)) as UserSettings["growthThresholds"],
      },
      "Study goals saved",
    );
  };

  const resetNumericSettings = async () => {
    setGoalMinutes(String(Math.round(DEFAULT_SETTINGS.dailyGoalSeconds / 60)));
    setWarningMinutes(String(Math.round(DEFAULT_SETTINGS.inactivityWarningSeconds / 60)));
    setThresholds(DEFAULT_SETTINGS.growthThresholds.map((s) => String(Math.round(s / 60))));
    await apply(
      {
        dailyGoalSeconds: DEFAULT_SETTINGS.dailyGoalSeconds,
        inactivityWarningSeconds: DEFAULT_SETTINGS.inactivityWarningSeconds,
        growthThresholds: DEFAULT_SETTINGS.growthThresholds,
      },
      "Study goals & thresholds reset to default",
    );
  };

  const resetAppearanceSettings = () =>
    apply(
      {
        seasonMode: DEFAULT_SETTINGS.seasonMode,
        theme: DEFAULT_SETTINGS.theme,
        reducedQuality: DEFAULT_SETTINGS.reducedQuality,
        camera: { ...DEFAULT_SETTINGS.camera },
      },
      "Garden & appearance reset to default",
    );

  const resetAudioSettings = () =>
    apply({ audio: { ...DEFAULT_SETTINGS.audio } }, "Audio reset to default");

  const onConfirmResetGarden = async () => {
    await resetGarden();
    useGardenUiStore.getState().selectTree(null);
    setGoalMinutes(String(Math.round(DEFAULT_SETTINGS.dailyGoalSeconds / 60)));
    setWarningMinutes(String(Math.round(DEFAULT_SETTINGS.inactivityWarningSeconds / 60)));
    setThresholds(DEFAULT_SETTINGS.growthThresholds.map((s) => String(Math.round(s / 60))));
    setConfirmResetGarden(false);
    setNotice("Garden reset to default");
  };

  const exportData = () => {
    const payload = buildBackup({ sessions, trees, settings, activeTimer, milestones });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `study-garden-backup-${now ? new Date(now).toISOString().slice(0, 10) : "export"}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Backup exported");
  };

  const onFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const parsed = backupSchema.safeParse(JSON.parse(await file.text()));
      if (!parsed.success) {
        setError(`Invalid backup: ${parsed.error.issues[0]?.message ?? "unexpected format"}`);
        return;
      }
      setPendingBackup(parsed.data);
    } catch {
      setError("Invalid backup file: could not read JSON");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">Tune your study goals, garden atmosphere, and local data.</p>
      </div>

      {error ? <p role="alert" className="rounded-2xl border border-[#e6b8ae] bg-[#fdf1ee] p-3 text-xs text-[#a95344]">{error}</p> : null}
      {notice ? <p className="rounded-2xl border border-primary/30 bg-primary/15 p-3 text-xs text-[#4c6b50]">{notice}</p> : null}

      <Card className="p-5">
        <h2 className="mb-1 text-sm font-semibold">Study goals & growth</h2>
        <Separator className="my-2" />
        <SettingRow
          title="Daily study target"
          description={`Current: ${formatDuration(settings.dailyGoalSeconds)} per day`}
          control={<Input type="number" min={1} className="w-24" value={goalMinutes} onChange={(e) => setGoalMinutes(e.target.value)} />}
        />
        <SettingRow
          title="Inactivity reminder"
          description="Warn if a stopwatch is left running. Recorded time is never discarded."
          control={<Input type="number" min={1} className="w-24" value={warningMinutes} onChange={(e) => setWarningMinutes(e.target.value)} />}
        />
        <Separator className="my-2" />
        <p className="mb-1 text-xs font-medium text-secondary-foreground">Growth thresholds (minutes)</p>
        <p className="mb-3 text-[11px] text-muted-foreground">
          Stage 1 below {thresholds[0] || DEFAULT_THRESHOLDS[0] / 60}m, then stages 2–5 at these marks.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {thresholds.map((value, i) => (
            <div key={i} className="flex flex-col gap-1">
              <Label htmlFor={`threshold-${i}`}>Stage {i + 2}</Label>
              <Input
                id={`threshold-${i}`}
                type="number"
                min={1}
                value={value}
                onChange={(e) => setThresholds((prev) => prev.map((v, idx) => (idx === i ? e.target.value : v)))}
              />
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => void resetNumericSettings()}>
            Reset goals & thresholds to default
          </Button>
          <Button size="sm" onClick={() => void saveNumericSettings()}>Save goals & thresholds</Button>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-sm font-semibold">Garden & appearance</h2>
        <Separator className="my-2" />
        <SettingRow
          title="Season display"
          description="Automatic uses the calendar season (winter on 24–25 December). A fixed choice overrides it and never alters tree growth."
          control={
            <select
              aria-label="Season display"
              value={settings.seasonMode}
              onChange={(e) => void apply({ seasonMode: e.target.value as "automatic" | Season })}
              className="h-9 rounded-xl border border-input bg-background/70 px-2.5 text-xs outline-none focus:border-primary"
            >
              <option value="automatic">Automatic</option>
              <option value="spring">Spring</option>
              <option value="summer">Summer</option>
              <option value="autumn">Autumn</option>
              <option value="winter">Winter</option>
            </select>
          }
        />
        <SettingRow
          title="Appearance"
          control={
            <select
              aria-label="Appearance theme"
              value={settings.theme}
              onChange={(e) => void apply({ theme: e.target.value as ThemeName })}
              className="h-9 rounded-xl border border-input bg-background/70 px-2.5 text-xs outline-none focus:border-primary"
            >
              <option value="cream">Cream</option>
              <option value="sage">Sage</option>
              <option value="dusk">Dusk</option>
            </select>
          }
        />
        <SettingRow
          title="Reduced quality mode"
          description="Lower pixel ratio, fewer props, no shadows for weaker devices."
          control={
            <Switch
              aria-label="Reduced quality mode"
              checked={settings.reducedQuality}
              onCheckedChange={(v) => void apply({ reducedQuality: v })}
            />
          }
        />
        <SettingRow
          title="Camera zoom"
          control={
            <div className="flex w-40 items-center gap-2">
              <Slider
                aria-label="Camera zoom"
                value={settings.camera.zoom}
                min={0.7}
                max={1.5}
                step={0.05}
                onValueChange={(v) => void apply({ camera: { ...settings.camera, zoom: v } })}
              />
              <span className="w-8 text-right text-xs tabular-nums">{settings.camera.zoom.toFixed(2)}</span>
            </div>
          }
        />
        <SettingRow
          title="Gentle auto-rotation"
          control={
            <Switch
              aria-label="Gentle auto-rotation"
              checked={settings.camera.autoRotate}
              onCheckedChange={(v) => void apply({ camera: { ...settings.camera, autoRotate: v } })}
            />
          }
        />
        <SettingRow
          title="Timezone"
          description={`${timezone} — all dates follow your local calendar day.`}
          control={null}
        />
        <div className="mt-2 flex justify-end">
          <Button variant="outline" size="sm" onClick={() => void resetAppearanceSettings()}>
            Reset garden & appearance to default
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-sm font-semibold">Audio</h2>
        <p className="text-[11px] text-muted-foreground">Original synthesized sounds; audio starts only after you enable it.</p>
        <Separator className="my-2" />
        <SettingRow
          title="Global mute"
          control={
            <Switch
              aria-label="Global mute"
              checked={!settings.audio.muted}
              onCheckedChange={(v) => void apply({ audio: { ...settings.audio, muted: !v } })}
            />
          }
        />
        {[
          ["music", "Background music"],
          ["ambient", "Ambient nature"],
          ["sfx", "Interaction sounds"],
        ].map(([key, label]) => (
          <SettingRow
            key={key}
            title={label}
            control={
              <div className="flex w-40 items-center gap-2">
                <Slider
                  aria-label={label}
                  value={settings.audio[key as "music" | "ambient" | "sfx"]}
                  onValueChange={(v) =>
                    void apply({ audio: { ...settings.audio, muted: false, [key]: v } })
                  }
                />
                <span className="w-8 text-right text-xs tabular-nums">
                  {Math.round(settings.audio[key as "music" | "ambient" | "sfx"] * 100)}
                </span>
              </div>
            }
          />
        ))}
        <SettingRow
          title="Ambient soundscape"
          control={
            <select
              aria-label="Ambient soundscape"
              value={settings.audio.ambientType}
              onChange={(e) => void apply({ audio: { ...settings.audio, ambientType: e.target.value as AmbientType } })}
              className="h-9 rounded-xl border border-input bg-background/70 px-2.5 text-xs outline-none focus:border-primary"
            >
              <option value="birds">Birds</option>
              <option value="wind">Wind</option>
              <option value="water">Water</option>
              <option value="leaves">Leaves</option>
            </select>
          }
        />
        <div className="mt-2 flex justify-end">
          <Button variant="outline" size="sm" onClick={() => void resetAudioSettings()}>
            Reset audio to default
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-sm font-semibold">Data backup</h2>
        <p className="text-[11px] text-muted-foreground">
          All data stays in this browser via IndexedDB. Export a JSON backup to move or restore it.
        </p>
        <Separator className="my-2" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportData}>
              <Download className="h-4 w-4" /> Export JSON
            </Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" /> Import backup
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void onFileChange(e)}
            />
          </div>
          <Button variant="destructive" onClick={() => setConfirmResetGarden(true)}>
            <RotateCcw className="h-4 w-4" /> Reset your garden to default
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={!!pendingBackup}
        onOpenChange={(v) => !v && setPendingBackup(null)}
        title="Restore this backup?"
        description={pendingBackup
          ? `Contains ${pendingBackup.data.sessions.length} sessions, ${pendingBackup.data.trees.length} trees, and ${pendingBackup.data.milestones.length} milestones. Restoring replaces all current data in this browser.`
          : ""}
        confirmLabel="Replace data"
        destructive
        onConfirm={async () => {
          if (!pendingBackup) return;
          const snapshot = await restoreBackup(pendingBackup);
          applySnapshot(snapshot);
          setThresholds(snapshot.settings.growthThresholds.map((s) => String(Math.round(s / 60))));
          setGoalMinutes(String(Math.round(snapshot.settings.dailyGoalSeconds / 60)));
          setWarningMinutes(String(Math.round(snapshot.settings.inactivityWarningSeconds / 60)));
          setPendingBackup(null);
          setNotice("Backup restored");
        }}
      />

      <ConfirmDialog
        open={confirmResetGarden}
        onOpenChange={setConfirmResetGarden}
        title="Reset your garden to default?"
        description="Are you sure you want to remove all sessions, trees, notes, milestones, and the active timer, and restore every setting to default? This cannot be undone."
        confirmLabel="Reset everything"
        destructive
        onConfirm={onConfirmResetGarden}
      />
    </div>
  );
}
