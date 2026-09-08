"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Boxes,
  LayoutDashboard,
  Search,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useClock } from "@/hooks/useClock";
import { liveStatusLabel } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { useDashboardStore } from "@/store/useDashboardStore";
import type { DataSourceMode } from "@/types/dashboard";

function sourceLabel(mode: DataSourceMode, realtimeEnabled: boolean) {
  return liveStatusLabel({ realtimeEnabled, dataSource: mode });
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
        <span className="text-[11px] font-medium text-cyan-300/80">
          Giờ hệ thống
        </span>
        <span className="text-sm text-white">
          <span className="font-mono tabular-nums">{timeStr}</span>
          <span className="text-slate-500"> · {dateStr}</span>
        </span>
      </div>

      <div className="relative mx-auto w-full max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Tìm khu vực hoặc camera…"
          className="h-9 w-full rounded-lg border border-white/10 bg-white/5 pl-9 pr-3 text-sm text-slate-200 outline-none placeholder:text-slate-500 focus:border-cyan-400/40 focus:shadow-[0_0_20px_rgba(34,211,238,0.15)]"
        />
      </div>

      <div className="ml-auto flex items-center gap-2">
        <div
          className={cn(
            "hidden items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] xl:flex",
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
          <span className="font-mono tabular-nums text-slate-400">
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
          aria-label={realtimeEnabled ? "Ngắt kết nối camera" : "Kết nối camera"}
        >
          {realtimeEnabled ? (
            <WifiOff className="h-3.5 w-3.5" />
          ) : (
            <Wifi className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">
            {isConnecting
              ? "Đang kết nối…"
              : realtimeEnabled
                ? "Ngắt kết nối"
                : "Kết nối camera"}
          </span>
        </Button>

        <Button
          variant="neon"
          size="sm"
          onClick={onToggle2D3D}
          className="relative overflow-hidden"
          aria-label="Chuyển bản đồ 2D hoặc 3D"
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
                  <span className="hidden sm:inline">Bản đồ 3D</span>
                </>
              ) : (
                <>
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Bảng 2D</span>
                </>
              )}
            </motion.span>
          </AnimatePresence>
        </Button>
      </div>
    </header>
  );
}
