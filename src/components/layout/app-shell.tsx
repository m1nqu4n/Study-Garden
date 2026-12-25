"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import {
  CalendarDays,
  ChartNoAxesCombined,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Route,
  Settings,
  Sprout,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { audioEngine } from "@/lib/audio/audio-engine";
import { useNow } from "@/hooks/use-now";
import { useStudyStore } from "@/stores/study-store";
import { formatDuration, getSeasonForDate } from "@/features/study/domain";
import { ManualEntryDialog } from "@/components/timer/manual-entry-dialog";

const NAV = [
  { href: "/", label: "Garden", icon: Sprout },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/journey", label: "Journey", icon: Route },
  { href: "/statistics", label: "Statistics", icon: ChartNoAxesCombined },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const refresh = useStudyStore((s) => s.refresh);
  const settings = useStudyStore((s) => s.settings);
  const trees = useStudyStore((s) => s.trees);
  const saveSettings = useStudyStore((s) => s.saveSettings);
  const [manualOpen, setManualOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);
  const contentRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  React.useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  React.useEffect(() => {
    audioEngine.setSettings(settings.audio);
  }, [settings.audio]);

  React.useEffect(() => {
    if (!contentRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(contentRef.current, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" });
    }, contentRef);
    return () => ctx.revert();
  }, [pathname]);

  const totalSeconds = trees.reduce((sum, t) => sum + t.totalDurationSeconds, 0);
  const now = useNow();
  const season = getSeasonForDate(new Date(now ?? 0), settings.seasonMode);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-border bg-card/80 transition-[width] duration-300 md:flex",
          collapsed ? "w-[72px]" : "w-56",
        )}
      >
        <div className="flex h-16 items-center gap-2.5 px-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-primary/25 text-[#58775b]">
            <Sprout className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight">Study Garden</p>
              <p className="truncate text-[11px] text-muted-foreground">Grow every day</p>
            </div>
          )}
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-2.5 py-2" aria-label="Main navigation">
          {NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-primary/20 text-[#4c6b50]" : "text-secondary-foreground hover:bg-secondary",
                  collapsed && "justify-center px-0",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-2.5">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-xs text-muted-foreground hover:bg-secondary cursor-pointer",
              collapsed && "justify-center px-0",
            )}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/70 px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/20 text-[#58775b] md:hidden">
              <Sprout className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold capitalize">
                {now
                  ? new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long" }).format(new Date(now))
                  : "Your miniature world"}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {season} · {formatDuration(totalSeconds)} studied · {trees.length} trees
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void saveSettings({ audio: { ...settings.audio, muted: !settings.audio.muted } })}
              aria-label={settings.audio.muted ? "Unmute audio" : "Mute audio"}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-secondary-foreground hover:bg-secondary cursor-pointer"
            >
              {settings.audio.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setManualOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-medium text-primary-foreground hover:brightness-95 cursor-pointer soft-shadow"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add study</span>
            </button>
          </div>
        </header>

        <main ref={contentRef} className="min-h-0 flex-1 overflow-y-auto">
          {children}
        </main>

        <nav
          className="flex h-16 shrink-0 items-center justify-around border-t border-border bg-card/90 px-1 md:hidden"
          aria-label="Mobile navigation"
        >
          {NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium",
                  active ? "text-[#4c6b50]" : "text-muted-foreground",
                )}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <ManualEntryDialog open={manualOpen} onOpenChange={setManualOpen} />
    </div>
  );
}
