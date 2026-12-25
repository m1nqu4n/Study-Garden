"use client";

import { create } from "zustand";
import type { GardenSnapshot, UserSettings } from "../types";
import { DEFAULT_SETTINGS } from "../features/study/domain";
import * as service from "../features/study/study-service";

interface StudyStore extends GardenSnapshot {
  ready: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  startOrResume: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: (notes?: string) => Promise<void>;
  reset: () => Promise<void>;
  setNotes: (notes: string) => Promise<void>;
  markWarning: () => Promise<void>;
  addManual: (input: service.ManualSessionInput) => Promise<void>;
  editSession: (id: string, patch: service.SessionPatch) => Promise<void>;
  removeSession: (id: string) => Promise<void>;
  saveTreeNotes: (date: string, notes: string) => Promise<void>;
  saveSettings: (patch: Partial<UserSettings>) => Promise<void>;
  resetMilestones: () => Promise<void>;
  resetGarden: () => Promise<void>;
  applySnapshot: (snapshot: GardenSnapshot) => void;
  tick: () => Promise<void>;
}

function apply(snapshot: GardenSnapshot) {
  return {
    sessions: snapshot.sessions,
    trees: snapshot.trees,
    settings: snapshot.settings,
    activeTimer: snapshot.activeTimer,
    milestones: snapshot.milestones,
    ready: true,
    error: null,
  };
}

export const useStudyStore = create<StudyStore>((set, get) => {
  const run = async (fn: () => Promise<GardenSnapshot>) => {
    try {
      set(apply(await fn()));
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to save data", ready: true });
      throw error;
    }
  };

  return {
    sessions: [],
    trees: [],
    settings: DEFAULT_SETTINGS,
    activeTimer: null,
    milestones: [],
    ready: false,
    error: null,

    refresh: () => run(service.syncTrees),
    applySnapshot: (snapshot) => set(apply(snapshot)),
    startOrResume: () => run(service.startOrResumeTimer),
    pause: () => run(service.pauseTimer),
    resume: () => run(service.resumeTimer),
    stop: (notes) => run(() => service.stopTimer(notes)),
    reset: () => run(service.resetTimer),
    setNotes: (notes) => service.setTimerNotes(notes),
    markWarning: () => service.markInactivityWarning(),
    addManual: (input) => run(() => service.addManualSession(input)),
    editSession: (id, patch) => run(() => service.updateSession(id, patch)),
    removeSession: (id) => run(() => service.deleteSession(id)),
    saveTreeNotes: (date, notes) => run(() => service.setTreeNotes(date, notes)),
    saveSettings: (patch) => run(() => service.updateSettings(patch)),
    resetMilestones: () => run(service.resetMilestones),
    resetGarden: () => run(service.resetGarden),
    tick: async () => {
      if (get().activeTimer?.status === "running") {
        try {
          set(apply(await service.syncTrees()));
        } catch {
          // Keep UI alive when IndexedDB is temporarily unavailable.
        }
      }
    },
  };
});

interface GardenUiStore {
  sidebarCollapsed: boolean;
  selectedDate: string | null;
  cameraRequest: { x: number; z: number; nonce: number } | null;
  toggleSidebar: () => void;
  selectTree: (date: string | null, focus?: { x: number; z: number }) => void;
  clearCameraRequest: () => void;
}

export const useGardenUiStore = create<GardenUiStore>((set) => ({
  sidebarCollapsed: false,
  selectedDate: null,
  cameraRequest: null,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  selectTree: (date, focus) =>
    set((s) => ({
      selectedDate: date,
      cameraRequest: focus
        ? { x: focus.x, z: focus.z, nonce: (s.cameraRequest?.nonce ?? 0) + 1 }
        : null,
    })),
  clearCameraRequest: () => set({ cameraRequest: null }),
}));
