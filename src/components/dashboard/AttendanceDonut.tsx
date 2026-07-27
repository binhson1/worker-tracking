"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GaugeChart } from "@/components/dashboard/GaugeChart";
import type { AttendanceBreakdown } from "@/types/dashboard";

interface AttendanceDonutProps {
  attendance: AttendanceBreakdown;
  safetyRate: number;
  helmetRate: number;
  gloveRate: number;
}

const COLORS = {
  present: "#22d3ee",
  absent: "#fb7185",
  onLeave: "#a78bfa",
  onBreak: "#fbbf24",
};

export function AttendanceDonut({
  attendance,
  safetyRate,
  helmetRate,
  gloveRate,
}: AttendanceDonutProps) {
  const pieData = [
    { name: "Có mặt", value: attendance.present, color: COLORS.present },
    { name: "Vắng", value: attendance.absent, color: COLORS.absent },
    { name: "Nghỉ phép", value: attendance.onLeave, color: COLORS.onLeave },
    { name: "Nghỉ giữa ca", value: attendance.onBreak, color: COLORS.onBreak },
  ].filter((d) => d.value > 0);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Chấm công & PPE</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="relative h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="58%"
                  outerRadius="82%"
                  paddingAngle={3}
                  stroke="none"
                >
                  {pieData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={entry.color}
                      style={{ filter: `drop-shadow(0 0 6px ${entry.color})` }}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(2,6,23,0.92)",
                    border: "1px solid rgba(34,211,238,0.35)",
                    borderRadius: 8,
                    fontSize: 12,
                    color: "#e2e8f0",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-semibold text-white">
                {attendance.presentRate.toFixed(0)}%
              </span>
              <span className="text-[10px] uppercase tracking-widest text-slate-400">
                Có mặt
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <GaugeChart
              value={safetyRate}
              label="Safety"
              color="#34d399"
              size={110}
            />
            <GaugeChart
              value={helmetRate}
              label="Helmet"
              color="#22d3ee"
              size={110}
            />
            <GaugeChart
              value={gloveRate}
              label="Gloves"
              color="#e879f9"
              size={110}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {pieData.map((item) => (
            <div
              key={item.name}
              className="rounded-lg border border-white/8 bg-white/[0.03] px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: item.color,
                    boxShadow: `0 0 8px ${item.color}`,
                  }}
                />
                <span className="text-[10px] uppercase tracking-wider text-slate-400">
                  {item.name}
                </span>
              </div>
              <p className="mt-1 font-mono text-lg text-white">{item.value}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
