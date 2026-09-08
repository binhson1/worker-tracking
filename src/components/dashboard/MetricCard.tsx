"use client";

import { motion } from "framer-motion";
import { type LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SourceBadge, type MetricSource } from "@/components/dashboard/SourceBadge";
import { cn, formatNumber } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  accent?: "cyan" | "magenta" | "violet" | "emerald" | "amber" | "rose";
  trend?: { label: string; positive?: boolean };
  source?: MetricSource;
  className?: string;
}

const accentMap = {
  cyan: {
    glow: "shadow-[0_0_30px_rgba(34,211,238,0.12)]",
    icon: "text-cyan-300 bg-cyan-400/10 border-cyan-400/30",
    bar: "from-cyan-400 to-cyan-200",
  },
  magenta: {
    glow: "shadow-[0_0_30px_rgba(232,121,249,0.12)]",
    icon: "text-fuchsia-300 bg-fuchsia-400/10 border-fuchsia-400/30",
    bar: "from-fuchsia-400 to-pink-300",
  },
  violet: {
    glow: "shadow-[0_0_30px_rgba(167,139,250,0.12)]",
    icon: "text-violet-300 bg-violet-400/10 border-violet-400/30",
    bar: "from-violet-400 to-indigo-300",
  },
  emerald: {
    glow: "shadow-[0_0_30px_rgba(52,211,153,0.12)]",
    icon: "text-emerald-300 bg-emerald-400/10 border-emerald-400/30",
    bar: "from-emerald-400 to-teal-300",
  },
  amber: {
    glow: "shadow-[0_0_30px_rgba(251,191,36,0.12)]",
    icon: "text-amber-300 bg-amber-400/10 border-amber-400/30",
    bar: "from-amber-400 to-yellow-300",
  },
  rose: {
    glow: "shadow-[0_0_30px_rgba(251,113,133,0.12)]",
    icon: "text-rose-300 bg-rose-400/10 border-rose-400/30",
    bar: "from-rose-400 to-orange-300",
  },
};

export function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = "cyan",
  trend,
  source,
  className,
}: MetricCardProps) {
  const a = accentMap[accent];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      whileHover={{ y: -2 }}
      className={cn("h-full", className)}
    >
      <Card className={cn("h-full transition-shadow duration-300 hover:border-white/20", a.glow)}>
        <div className={cn("absolute inset-x-0 top-0 h-px bg-gradient-to-r opacity-80", a.bar)} />
        <CardHeader className="flex-row items-start justify-between space-y-0">
          <div className="flex flex-col gap-1">
            <CardTitle>{title}</CardTitle>
            {source && <SourceBadge source={source} />}
          </div>
          <div className={cn("rounded-lg border p-2", a.icon)}>
            <Icon className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="font-mono text-3xl font-semibold tracking-tight text-white tabular-nums">
            {typeof value === "number" ? formatNumber(value) : value}
          </div>
          {(subtitle || trend) && (
            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
              {subtitle && <span className="text-slate-400">{subtitle}</span>}
              {trend && (
                <span
                  className={cn(
                    "font-mono",
                    trend.positive === false ? "text-rose-300" : "text-emerald-300",
                  )}
                >
                  {trend.label}
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
