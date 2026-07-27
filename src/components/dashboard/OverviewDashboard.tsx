"use client";

import { motion } from "framer-motion";
import {
  Clock3,
  HardHat,
  ShieldCheck,
  Siren,
  Users,
  Zap,
} from "lucide-react";
import { AttendanceDonut } from "@/components/dashboard/AttendanceDonut";
import { DailyTrendChart } from "@/components/dashboard/DailyTrendChart";
import { IncidentList } from "@/components/dashboard/IncidentList";
import { LiveCameraPanel } from "@/components/dashboard/LiveCameraPanel";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { ProductivityTrend } from "@/components/dashboard/ProductivityTrend";
import { ZoneDensityBars } from "@/components/dashboard/ZoneDensityBars";
import { ZoneHeatmap } from "@/components/dashboard/ZoneHeatmap";
import { formatHours, formatPercent } from "@/lib/utils";
import { useDashboardStore } from "@/store/useDashboardStore";

export function OverviewDashboard() {
  const data = useDashboardStore((s) => s.data);
  const metrics = useDashboardStore((s) => s.metrics);
  const liveCameras = useDashboardStore((s) => s.liveCameras);
  const searchQuery = useDashboardStore((s) => s.searchQuery);

  if (!data || !metrics) return null;

  const q = searchQuery.trim().toLowerCase();
  const filteredWorkers = q
    ? data.workers.filter(
        (w) =>
          w.name.toLowerCase().includes(q) ||
          w.id.toLowerCase().includes(q) ||
          w.role.toLowerCase().includes(q) ||
          w.zoneId.toLowerCase().includes(q),
      )
    : data.workers;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-4 p-4 md:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-cyan-300/70">
            Command overview
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white md:text-3xl">
            Workforce Intelligence
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Theo dõi hiện diện, PPE compliance và mật độ lao động theo thời gian thực.
          </p>
        </div>
        <div className="rounded-lg border border-cyan-400/20 bg-cyan-400/5 px-3 py-2 font-mono text-xs text-cyan-100">
          Ca hiện tại:{" "}
          <span className="text-white">
            {data.shifts.find((s) => s.id === "shift-morning")?.name ?? "—"}
          </span>
          {" · "}
          kỳ vọng {metrics.expectedHeadcount} người
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <MetricCard
          title="Công nhân / ca"
          value={`${metrics.attendance.present + metrics.attendance.onBreak}/${metrics.expectedHeadcount}`}
          subtitle={`Roster ${metrics.totalWorkers} · Live ${metrics.liveOccupancy}`}
          icon={Users}
          accent="cyan"
          trend={{ label: `${formatPercent(metrics.attendance.presentRate)} có mặt`, positive: true }}
        />
        <MetricCard
          title="Năng suất ca"
          value={formatPercent(metrics.productivity)}
          subtitle="Trung bình score active workers"
          icon={Zap}
          accent="violet"
        />
        <MetricCard
          title="Safety compliance"
          value={formatPercent(metrics.safetyComplianceRate)}
          subtitle={`Helmet ${formatPercent(metrics.ppeHelmetRate)} · Gloves ${formatPercent(metrics.ppeGloveRate)}`}
          icon={ShieldCheck}
          accent="emerald"
        />
        <MetricCard
          title="Sự cố hôm nay"
          value={metrics.incidentsToday}
          subtitle={`Tháng này: ${metrics.incidentsMonth}`}
          icon={Siren}
          accent="rose"
          trend={{
            label: metrics.incidentsToday > 0 ? "Cần xử lý" : "Ổn định",
            positive: metrics.incidentsToday === 0,
          }}
        />
        <MetricCard
          title="Giờ làm TB"
          value={formatHours(metrics.avgWorkHours)}
          subtitle="Trong ngày (active)"
          icon={Clock3}
          accent="amber"
        />
        <MetricCard
          title="PPE alerts"
          value={filteredWorkers.filter((w) => !w.ppeCompliant && w.status === "present").length}
          subtitle="Không đạt chuẩn hiện tại"
          icon={HardHat}
          accent="magenta"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <ProductivityTrend data={data.hourlyMetrics} />
        </div>
        <div className="xl:col-span-2">
          <AttendanceDonut
            attendance={metrics.attendance}
            safetyRate={metrics.safetyComplianceRate}
            helmetRate={metrics.ppeHelmetRate}
            gloveRate={metrics.ppeGloveRate}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="xl:col-span-2">
          <ZoneDensityBars zones={metrics.topZones} />
        </div>
        <div className="xl:col-span-3">
          <ZoneHeatmap floors={data.floors} zones={data.zones} workers={filteredWorkers} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="xl:col-span-2">
          <DailyTrendChart data={data.dailyTrends} />
        </div>
        <div className="xl:col-span-2">
          <IncidentList incidents={data.incidents} zones={data.zones} />
        </div>
        <div className="xl:col-span-1">
          <LiveCameraPanel cameras={liveCameras} zones={data.zones} />
        </div>
      </div>

      {q && (
        <div className="rounded-xl border border-white/10 bg-slate-950/50 p-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-cyan-300/80">
            Kết quả tìm kiếm ({filteredWorkers.length})
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
            {filteredWorkers.slice(0, 9).map((w) => (
              <div
                key={w.id}
                className="rounded-lg border border-white/8 bg-white/[0.03] px-3 py-2"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-white">{w.name}</p>
                  <span className="font-mono text-[10px] text-slate-500">{w.id}</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {w.role} · {w.status} · PPE {w.ppeCompliant ? "OK" : "FAIL"}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
