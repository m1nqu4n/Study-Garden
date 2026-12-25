# Study Garden — Grow Every Day

Local-first 3D study tracker. One local calendar day grows one procedurally generated tree. No account, server, or cloud sync; all study history lives in IndexedDB in the browser.

## Run

Requires Node 20+ and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Other commands:

```bash
npm run build     # production build
npm run start     # serve production build
npm run lint      # ESLint
npm test          # domain unit tests (node --test)
```

## Features

- **Garden (`/`)**: cozy pastel clay isometric diorama with terrain, grass, flowers, rocks, paths, bridge, pond, cottage, and lanterns. One tree per studied local day, placed with non-overlapping spacing, with five distinct growth stages derived from that day's total study minutes (trunk, branches, leaf density, crown shape, flowers/fruits). Click a tree to highlight, focus the camera, and open its detail panel (date, species, duration, stage, sessions, time distribution, editable notes). Smooth scroll/button zoom, full 360° mouse rotation without snapping back, reset-camera button that restores the initial view, reduced-quality toggle, and four seasons (calendar-based by default, or fixed in Settings). On 24–25 December automatic season shows winter and a decorated Christmas tree with a star beside the cottage, choosing a free nearby spot when needed; a fixed season choice overrides winter, and the Christmas tree disappears at 00:00:00 on 26 December. Garden radius expands with total study time. Missed days show only natural ground and flowers, never damaged or placeholder trees.
- **Timer and manual entry**: timestamp-based stopwatch with start, pause/resume, finish, and reset with confirmation. Active timer persists across reloads and splits sessions at local midnight. Manual entries accept a date plus duration or start/end times. Multiple sessions per day accumulate; any session can be edited or deleted with confirmation, and tree totals/stages recalculate. Configurable inactivity warning never discards recorded time.
- **Calendar (`/calendar`)**: yearly GitHub-style heatmap with month/year navigation, intensity colors, tooltips, day states (studied, not studied, future, active, no data), and a day detail dialog for adding or editing sessions.
- **Journey (`/journey`)**: filterable timeline by date range, duration, and growth stage, with milestones, a confirmed reset-milestones action, and links back to a tree in the garden (`?date=YYYY-MM-DD`).
- **Statistics (`/statistics`)**: derived totals, consistency, streaks, and lightweight daily/weekly/monthly/yearly charts. No seeded or invented data.
- **Settings (`/settings`)**: daily goal, growth thresholds, season mode, theme, camera zoom/auto-rotate, inactivity warning, reduced quality, separate music/ambient/SFX volumes with global mute, per-section reset-to-default buttons, JSON backup export/import with Zod validation and preview, and a confirmed full garden reset that removes all data and restores every default.

## Architecture

- **Next.js 16 App Router + React 19 + TypeScript (strict) + Tailwind CSS 4**. Pages are static; all history loads client-side from Dexie/IndexedDB.
- `src/features/study/domain.ts`: pure calculations — local midnight splits, active timer segments, growth stages, garden radius, seasons (winter on Christmas dates in automatic mode), heatmap, statistics.
- `src/features/study/garden-layout.ts`: non-overlapping study tree placement with legacy relayout, plus Christmas tree spot selection near the cottage.
- `src/features/study/study-service.ts`: Dexie transactions for timer lifecycle, sessions, derived `DailyTree` rows, milestones, settings, and backup restore. `DailyTree` stores the once-assigned species, garden position, and notes; duration and stage derive from sessions.
- `src/stores/study-store.ts`: Zustand store bridging service snapshots to UI; `useGardenUiStore` holds selection and camera focus state.
- `src/components/garden/`: lazy-loaded (`ssr: false`) React Three Fiber scene split into `GardenCanvas`, `GardenScene`, `GardenTerrain`, `TreeInstances`, `TreeModel`, `ChristmasTree`, `EnvironmentProps`, `GardenCamera`, `GardenLighting`, and `InteractionController`. Shared geometries/materials, `InstancedMesh` for foliage/props, low-poly procedural meshes, demand-based rendering while idle, DPR cap, and reduced-quality mode. GSAP is used only for UI and camera-adjacent panel transitions.
- `src/lib/audio/audio-engine.ts`: Web Audio API synthesis for gentle music, ambient (birds, wind, water, leaves), and SFX. No external audio files or licensing issues; audio never autoplays while muted.
- `src/lib/validation/backup.ts`: Zod schema for versioned export/import.

Data model (IndexedDB database `study-garden`, version 1): `sessions`, `trees`, `settings`, `activeTimer`, `milestones`. History is never stored in `localStorage`.

## Backup

Settings → **Export backup** downloads `study-garden-backup-YYYY-MM-DD.json` containing all sessions, trees, settings, and milestones. **Import backup** validates the file with Zod, shows a preview, and replaces local data only after confirmation. Importing overwrites existing browser data; export first.

## Verification

- `npm run lint`: 0 errors, 0 warnings.
- `npm exec -- tsc --noEmit`: clean.
- `npm test`: 9/9 domain tests pass (midnight split, pause segments, active timer totals, thresholds, heatmap states, statistics, backup schema).
- `npm run build`: clean; all 5 routes prerendered as static.
- Browser smoke checks: manual entry, timer start/pause/resume/finish and reload persistence, camera controls, calendar detail, session edit dialog, settings export/import, zero console errors on all routes.

## Limitations

- Local-only: data stays in one browser profile; use JSON export/import to move between devices. Clearing site data deletes the garden.
- Audio is synthesized ambient music and sound effects, not recorded nature samples.
- 3D rendering requires WebGL; reduced-quality mode helps on low-end GPUs.
