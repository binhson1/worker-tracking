"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  BarChart3,
  Boxes,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Radar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useDashboardStore } from "@/store/useDashboardStore";

const NAV = [
  { href: "/", label: "Tổng quan", icon: LayoutDashboard, route: "overview" as const },
  { href: "/analytics", label: "Thống kê", icon: BarChart3, route: "analytics" as const },
  {
    href: "/visualization",
    label: "Bản đồ 3D",
    icon: Boxes,
    route: "visualization" as const,
  },
  { href: "/reports", label: "Nhật ký", icon: FileText, route: "reports" as const },
];

export function Sidebar() {
  const pathname = usePathname();
  const collapsed = useDashboardStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useDashboardStore((s) => s.toggleSidebar);
  const setActiveRoute = useDashboardStore((s) => s.setActiveRoute);
  const siteName = useDashboardStore(
    (s) => s.data?.meta.siteName ?? "Giám sát nhà xưởng",
  );

  return (
    <aside
      className={cn(
        "relative z-20 flex h-full flex-col border-r border-white/10 bg-slate-950/80 backdrop-blur-xl transition-all duration-300",
        collapsed ? "w-[72px]" : "w-[240px]",
      )}
    >
      <div className="flex h-16 items-center gap-3 border-b border-white/10 px-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-400/10 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.25)]">
          <Radar className="h-5 w-5" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-cyan-300/80">
              Giám sát nhà xưởng
            </p>
            <p className="truncate text-sm font-semibold text-white">{siteName}</p>
          </div>
        )}
      </div>

      <nav className="flex flex-1 flex-col gap-1 p-3">
        {NAV.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setActiveRoute(item.route)}
              className={cn(
                "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                active
                  ? "bg-cyan-400/10 text-cyan-100 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.35)]"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-100",
              )}
            >
              {active && (
                <motion.span
                  layoutId="nav-glow"
                  className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-cyan-300 shadow-[0_0_12px_#22d3ee]"
                />
              )}
              <Icon className={cn("h-4 w-4 shrink-0", active && "text-cyan-300")} />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <Button
          variant="ghost"
          size={collapsed ? "icon" : "default"}
          className="w-full justify-start"
          onClick={toggleSidebar}
          aria-label="Thu gọn hoặc mở rộng menu"
        >
          {collapsed ? <ChevronRight /> : <ChevronLeft />}
          {!collapsed && <span>Thu gọn</span>}
        </Button>
      </div>
    </aside>
  );
}
