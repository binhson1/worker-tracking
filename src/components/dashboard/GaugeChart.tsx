"use client";

import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { cn } from "@/lib/utils";

interface GaugeChartProps {
  value: number;
  label: string;
  max?: number;
  size?: number;
  color?: string;
  trackColor?: string;
  className?: string;
  unit?: string;
}

export function GaugeChart({
  value,
  label,
  max = 100,
  size = 140,
  color = "#22d3ee",
  trackColor = "rgba(148,163,184,0.15)",
  className,
  unit = "%",
}: GaugeChartProps) {
  const clamped = Math.min(max, Math.max(0, value));
  const data = [
    { name: "value", value: clamped },
    { name: "rest", value: Math.max(0, max - clamped) },
  ];

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <div style={{ width: size, height: size * 0.72 }} className="relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              startAngle={180}
              endAngle={0}
              innerRadius="72%"
              outerRadius="100%"
              dataKey="value"
              stroke="none"
              cy="90%"
            >
              <Cell
                fill={color}
                style={{ filter: `drop-shadow(0 0 8px ${color})` }}
              />
              <Cell fill={trackColor} />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end pb-1">
          <span className="font-mono text-[16px] font-semibold text-red tabular-nums">
            {clamped.toFixed(0)}
            <span className="text-sm text-slate-400">{unit}</span>
          </span>
        </div>
      </div>
      <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.2em] text-slate-400">
        {label}
      </p>
    </div>
  );
}
