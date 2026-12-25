import Dexie, { type Table } from "dexie";
import type {
  ActiveTimer,
  DailyTree,
  GardenMilestone,
  StudySession,
  UserSettings,
} from "../../types";

export class GardenDatabase extends Dexie {
  sessions!: Table<StudySession, string>;
  trees!: Table<DailyTree, string>;
  settings!: Table<UserSettings, string>;
  activeTimer!: Table<ActiveTimer, string>;
  milestones!: Table<GardenMilestone, string>;

  constructor() {
    super("study-garden");
    this.version(1).stores({
      sessions: "id, startedAt, endedAt, source",
      trees: "id, date, species",
      settings: "id",
      activeTimer: "id",
      milestones: "id, type, achievedAt",
    });
  }
}

let instance: GardenDatabase | null = null;

export function getDb(): GardenDatabase {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB is only available in the browser");
  }
  if (!instance) instance = new GardenDatabase();
  return instance;
}
