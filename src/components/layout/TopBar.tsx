"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Boxes,
  LayoutDashboard,
  Search,
  UserRound,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useClock } from "@/hooks/useClock";
import { cn } from "@/lib/utils";
import { useDashboardStore } from "@/store/useDashboardStore";
import type { DataSourceMode } from "@/types/dashboard";

function sourceLabel(mode: DataSourceMode, realtimeEnabled: boolean) {
  if (!realtimeEnabled && mode === "simulated") return "SIM";
  switch (mode) {
    case "live":
      return "LIVE WS";
    case "connecting":
      return "CONNECTING";
    case "simulated":
      return "SIM";
    default:
      return "OFFLINE";
  }
}

export function TopBar() {
  const now = useClock();
  const router = useRouter();
  const viewMode = useDashboardStore((s) => s.viewMode);
  const setViewMode = useDashboardStore((s) => s.setViewMode);
  const searchQuery = useDashboardStore((s) => s.searchQuery);
  const setSearchQuery = useDashboardStore((s) => s.setSearchQuery);
  const lastTickAt = useDashboardStore((s) => s.lastTickAt);
  const siteCode = useDashboardStore((s) => s.data?.meta.siteCode ?? "NF-A-01");
  const dataSource = useDashboardStore((s) => s.dataSource);
  const realtimeEnabled = useDashboardStore((s) => s.realtimeEnabled);
  const enableRealtime = useDashboardStore((s) => s.enableRealtime);
  const disableRealtime = useDashboardStore((s) => s.disableRealtime);
  const wsUrl = useDashboardStore((s) => s.wsUrl);
  const wsError = useDashboardStore((s) => s.wsError);

  const timeStr = now.toLocaleTimeString("vi-VN", { hour12: false });
  const dateStr = now.toLocaleDateString("vi-VN", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  const isLive = dataSource === "live";
  const isConnecting = dataSource === "connecting";

  const onToggle2D3D = () => {
    if (viewMode === "2d") {
      setViewMode("3d");
      router.push("/visualization");
    } else {
      setViewMode("2d");
      router.push("/");
    }
  };

  const onToggleRealtime = () => {
    if (realtimeEnabled) disableRealtime();
    else enableRealtime();
  };

  return (
    <header className="relative z-20 flex h-16 shrink-0 items-center gap-3 border-b border-white/10 bg-slate-950/70 px-4 backdrop-blur-xl md:px-6">
      <div className="hidden min-w-[140px] flex-col lg:flex">
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-cyan-300/70">
          System time
        </span>
        <span className="font-mono text-sm tabular-nums text-white">
          {timeStr}{" "}
          <span className="text-slate-500">· {dateStr}</span>
        </span>
      </div>

      <div className="relative mx-auto w-full max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Tìm công nhân, khu vực, camera…"
          className="h-9 w-full rounded-lg border border-white/10 bg-white/5 pl-9 pr-3 text-sm text-slate-200 outline-none placeholder:text-slate-500 focus:border-cyan-400/40 focus:shadow-[0_0_20px_rgba(34,211,238,0.15)]"
        />
      </div>

      <div className="ml-auto flex items-center gap-2">
        <div
          className={cn(
            "hidden items-center gap-2 rounded-lg border px-2.5 py-1.5 font-mono text-[10px] xl:flex",
            isLive
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
              : isConnecting
                ? "border-amber-400/30 bg-amber-400/10 text-amber-100"
                : "border-white/10 bg-white/5 text-slate-400",
          )}
          title={wsError ? `${wsUrl} — ${wsError}` : wsUrl}
        >
          {isLive || isConnecting ? (
            <Wifi className="h-3 w-3" />
          ) : (
            <WifiOff className="h-3 w-3" />
          )}
          <span className={cn(isLive && "animate-pulse")}>
            {sourceLabel(dataSource, realtimeEnabled)}
          </span>
          <span>·</span>
          <span className="max-w-[100px] truncate text-slate-400">{siteCode}</span>
          <span>·</span>
          <span>
            sync{" "}
            {lastTickAt
              ? new Date(lastTickAt).toLocaleTimeString("vi-VN", { hour12: false })
              : "--:--:--"}
          </span>
        </div>

        <Button
          variant={realtimeEnabled ? "neon" : "outline"}
          size="sm"
          onClick={onToggleRealtime}
          className="gap-1.5"
          title={wsError ?? wsUrl}
          aria-label={realtimeEnabled ? "Disconnect realtime" : "Connect realtime"}
        >
          {realtimeEnabled ? (
            <WifiOff className="h-3.5 w-3.5" />
          ) : (
            <Wifi className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">
            {isConnecting
              ? "Connecting…"
              : realtimeEnabled
                ? "Disconnect"
                : "Connect realtime"}
          </span>
        </Button>

        <Button
          variant="neon"
          size="sm"
          onClick={onToggle2D3D}
          className="relative overflow-hidden"
          aria-label="Toggle 2D/3D"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={viewMode}
              initial={{ y: 8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -8, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-1.5"
            >
              {viewMode === "2d" ? (
                <>
                  <Boxes className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">3D View</span>
                </>
              ) : (
                <>
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">2D Dash</span>
                </>
              )}
            </motion.span>
          </AnimatePresence>
        </Button>

        <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
          <Bell className="h-4 w-4" />
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-400 shadow-[0_0_8px_#fb7185]" />
        </Button>

        <Button variant="outline" size="sm" className="gap-2 pl-1.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-violet-500/20 text-violet-200">
            <UserRound className="h-3.5 w-3.5" />
          </span>
          <span className="hidden md:inline">Supervisor</span>
        </Button>
      </div>
    </header>
  );
}
