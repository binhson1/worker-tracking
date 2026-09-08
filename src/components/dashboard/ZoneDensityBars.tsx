"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useDashboardStore } from "@/store/useDashboardStore";
import type { ZoneDensity } from "@/types/dashboard";

interface ZoneDensityBarsProps {
  zones: ZoneDensity[];
}

function densityColor(density: number) {
  if (density >= 0.85) return "#fb7185";
  if (density >= 0.65) return "#fbbf24";
  if (density >= 0.4) return "#22d3ee";
  return "#34d399";
}

export function ZoneDensityBars({ zones }: ZoneDensityBarsProps) {
  const setSelectedZoneId = useDashboardStore((s) => s.setSelectedZoneId);
  const selectedZoneId = useDashboardStore((s) => s.selectedZoneId);
  const setViewMode = useDashboardStore((s) => s.setViewMode);

  const chartData = zones.map((z) => ({
    ...z,
    label: z.zoneName,
    pct: Math.round(z.density * 100),
  }));

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Mật độ theo khu</CardTitle>
        <p className="mt-1 text-sm text-slate-400">
          Bấm một khu để mở bản đồ 3D.
        </p>
      </CardHeader>
      <CardContent className="h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            layout="vertical"
            data={chartData}
            margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
          >
            <CartesianGrid stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" horizontal={false} />
            <XAxis
              type="number"
              domain={[0, 100]}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              unit="%"
            />
            <YAxis
              type="category"
              dataKey="label"
              width={100}
              tick={{ fill: "#cbd5e1", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "rgba(34,211,238,0.06)" }}
              contentStyle={{
                backgroundColor: "rgba(2,6,23,0.92)",
                border: "1px solid rgba(34,211,238,0.35)",
                borderRadius: 8,
                fontSize: 12,
                color: "#e2e8f0",
              }}
              formatter={(value, _name, item) => {
                const z = item?.payload as ZoneDensity & { pct: number };
                return [`${z.occupancy}/${z.capacity} (${value}%)`, "Mật độ"];
              }}
            />
            <Bar
              dataKey="pct"
              radius={[0, 6, 6, 0]}
              onClick={(entry) => {
                const z = entry as unknown as ZoneDensity;
                if (z?.zoneId) {
                  setSelectedZoneId(z.zoneId);
                  setViewMode("3d");
                }
              }}
              className="cursor-pointer"
            >
              {chartData.map((entry) => (
                <Cell
                  key={entry.zoneId}
                  fill={densityColor(entry.density)}
                  fillOpacity={selectedZoneId === entry.zoneId ? 1 : 0.85}
                  stroke={selectedZoneId === entry.zoneId ? "#fff" : "transparent"}
                  strokeWidth={1}
                  style={{ filter: `drop-shadow(0 0 6px ${densityColor(entry.density)})` }}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <p className={cn("mt-1 text-[12px] text-slate-500")}>
          Bấm cột để xem khu đó trên bản đồ 3D.
        </p>
      </CardContent>
    </Card>
  );
}
