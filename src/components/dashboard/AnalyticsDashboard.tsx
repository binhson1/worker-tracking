"use client";

import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DailyTrendChart } from "@/components/dashboard/DailyTrendChart";
import { ProductivityTrend } from "@/components/dashboard/ProductivityTrend";
import { useDashboardStore } from "@/store/useDashboardStore";

export function AnalyticsDashboard() {
  const data = useDashboardStore((s) => s.data);
  if (!data) return null;

  const roleMap = new Map<string, { role: string; count: number; productivity: number }>();
  for (const w of data.workers) {
    if (w.status !== "present" && w.status !== "break") continue;
    const prev = roleMap.get(w.role) ?? { role: w.role, count: 0, productivity: 0 };
    prev.count += 1;
    prev.productivity += w.productivityScore;
    roleMap.set(w.role, prev);
  }
  const roleData = [...roleMap.values()].map((r) => ({
    role: r.role,
    count: r.count,
    productivity: Math.round(r.productivity / r.count),
  }));

  const floorData = data.floors.map((f) => {
    const workers = data.workers.filter(
      (w) => w.floorId === f.id && (w.status === "present" || w.status === "break"),
    );
    return {
      floor: `T${f.level}`,
      occupancy: workers.length,
      avgScore:
        workers.length === 0
          ? 0
          : Math.round(workers.reduce((s, w) => s + w.productivityScore, 0) / workers.length),
    };
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 p-4 md:p-6"
    >
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-violet-300/70">
          Deep analytics
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-white md:text-3xl">
          Performance & Trends
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ProductivityTrend data={data.hourlyMetrics} />
        <DailyTrendChart data={data.dailyTrends} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Năng suất theo vai trò</CardTitle>
          </CardHeader>
          <CardContent className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={roleData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
                <XAxis dataKey="role" tick={{ fill: "#94a3b8", fontSize: 11 }} tickLine={false} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(2,6,23,0.92)",
                    border: "1px solid rgba(167,139,250,0.35)",
                    borderRadius: 8,
                    fontSize: 12,
                    color: "#e2e8f0",
                  }}
                />
                <Legend />
                <Bar dataKey="count" name="Số người" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                <Bar dataKey="productivity" name="Score TB" fill="#a78bfa" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Occupancy theo tầng</CardTitle>
          </CardHeader>
          <CardContent className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={floorData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
                <XAxis dataKey="floor" tick={{ fill: "#94a3b8", fontSize: 11 }} tickLine={false} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(2,6,23,0.92)",
                    border: "1px solid rgba(34,211,238,0.35)",
                    borderRadius: 8,
                    fontSize: 12,
                    color: "#e2e8f0",
                  }}
                />
                <Legend />
                <Bar dataKey="occupancy" name="Hiện diện" fill="#34d399" radius={[6, 6, 0, 0]} />
                <Bar dataKey="avgScore" name="Score TB" fill="#e879f9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );
}
