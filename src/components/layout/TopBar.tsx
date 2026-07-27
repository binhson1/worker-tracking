"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Boxes,
  LayoutDashboard,
  Search,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useClock } from "@/hooks/useClock";
import { useDashboardStore } from "@/store/useDashboardStore";

export function TopBar() {
  const now = useClock();
  const router = useRouter();
  const viewMode = useDashboardStore((s) => s.viewMode);
  const setViewMode = useDashboardStore((s) => s.setViewMode);
  const searchQuery = useDashboardStore((s) => s.searchQuery);
  const setSearchQuery = useDashboardStore((s) => s.setSearchQuery);
  const lastTickAt = useDashboardStore((s) => s.lastTickAt);
  const siteCode = useDashboardStore((s) => s.data?.meta.siteCode ?? "NF-A-01");

  const timeStr = now.toLocaleTimeString("vi-VN", { hour12: false });
  const dateStr = now.toLocaleDateString("vi-VN", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  const onToggle2D3D = () => {
    if (viewMode === "2d") {
      setViewMode("3d");
      router.push("/visualization");
    } else {
      setViewMode("2d");
      router.push("/");
    }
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
        <div className="hidden items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-[10px] text-slate-400 xl:flex">
          <span className="text-cyan-300">{siteCode}</span>
          <span>·</span>
          <span>
            sync{" "}
            {lastTickAt
              ? new Date(lastTickAt).toLocaleTimeString("vi-VN", { hour12: false })
              : "--:--:--"}
          </span>
        </div>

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
