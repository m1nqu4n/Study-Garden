"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { Focus, ImageDown, ImageUp, Loader2, Minus, Plus, Sparkles } from "lucide-react";
import { SEASON_LABELS, getSeasonForDate, isChristmasDate } from "@/features/study/domain";
import { useNow } from "@/hooks/use-now";
import { audioEngine } from "@/lib/audio/audio-engine";
import { useGardenUiStore, useStudyStore } from "@/stores/study-store";
import { StudyTimer } from "@/components/timer/study-timer";
import { TreeDetailPanel } from "./tree-detail-panel";

const GardenCanvas = dynamic(() => import("./garden-canvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      Planting your garden...
    </div>
  ),
});

function cameraCommand(type: string, factor?: number) {
  window.dispatchEvent(new CustomEvent("garden:camera", { detail: { type, factor } }));
}

export function GardenView() {
  const ready = useStudyStore((s) => s.ready);
  const trees = useStudyStore((s) => s.trees);
  const settings = useStudyStore((s) => s.settings);
  const saveSettings = useStudyStore((s) => s.saveSettings);
  const selectedDate = useGardenUiStore((s) => s.selectedDate);
  const selectTree = useGardenUiStore((s) => s.selectTree);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const now = useNow();
  const season = getSeasonForDate(new Date(now ?? 0), settings.seasonMode);
  const christmas = isChristmasDate(new Date(now ?? 0));
  const selectedTree = trees.find((t) => t.date === selectedDate) ?? null;

  React.useEffect(() => {
    const initialDate = new URLSearchParams(window.location.search).get("date");
    if (!ready || !initialDate || selectedDate) return;
    const tree = trees.find((t) => t.date === initialDate);
    if (tree) selectTree(tree.date, tree.gardenPosition);
  }, [ready, selectedDate, trees, selectTree]);

  React.useEffect(() => {
    if (!selectedDate || !panelRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(panelRef.current, { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: 0.3, ease: "power2.out" });
    }, panelRef);
    return () => ctx.revert();
  }, [selectedDate]);

  return (
    <div className="relative h-full min-h-[420px] w-full overflow-hidden">
      <GardenCanvas
        trees={trees}
        season={season}
        settings={settings}
        selectedDate={selectedDate}
        christmas={christmas}
      />

      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-border bg-card/80 px-3 py-1.5 text-xs font-medium backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-[#c8a05a]" />
            {SEASON_LABELS[season]} garden
            {!ready ? <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" /> : null}
          </div>

          <div className="pointer-events-auto flex flex-col gap-1.5">
            <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card/85 backdrop-blur-sm">
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => cameraCommand("zoom", 1.22)}
                className="p-2 text-secondary-foreground hover:bg-secondary cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => cameraCommand("zoom", 0.82)}
                className="border-t border-border p-2 text-secondary-foreground hover:bg-secondary cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Reset camera"
                onClick={() => cameraCommand("reset")}
                className="border-t border-border p-2 text-secondary-foreground hover:bg-secondary cursor-pointer"
              >
                <Focus className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              aria-label="Toggle reduced quality mode"
              title={settings.reducedQuality ? "Switch to full quality" : "Switch to reduced quality"}
              onClick={() => {
                audioEngine.playSfx(settings.reducedQuality ? "qualityUp" : "qualityDown");
                void saveSettings({ reducedQuality: !settings.reducedQuality });
              }}
              className={`flex items-center justify-center rounded-2xl border p-2 backdrop-blur-sm cursor-pointer ${
                settings.reducedQuality
                  ? "border-primary bg-primary/20 text-[#4c6b50]"
                  : "border-border bg-card/85 text-muted-foreground hover:bg-secondary"
              }`}
            >
              {settings.reducedQuality ? (
                <ImageUp className="h-4 w-4" />
              ) : (
                <ImageDown className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div className="pointer-events-auto w-full max-w-[300px]">
            <StudyTimer />
          </div>
          <div className="hidden rounded-full border border-border bg-card/75 px-3 py-1.5 text-[11px] text-muted-foreground backdrop-blur-sm lg:block">
            Click a tree to inspect its day
          </div>
        </div>
      </div>

      {selectedTree ? (
        <div
          ref={panelRef}
          className="pointer-events-none absolute inset-y-3 right-3 z-10 w-[min(360px,calc(100%-1.5rem))] md:inset-y-5 md:right-5"
        >
          <TreeDetailPanel key={selectedTree.date} tree={selectedTree} />
        </div>
      ) : null}
    </div>
  );
}
