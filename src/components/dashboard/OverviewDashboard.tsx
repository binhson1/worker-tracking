"use client";

import { motion } from "framer-motion";
import {
  HardHat,
  MapPin,
  Radio,
  ShieldCheck,
  Users,
  Waypoints,
} from "lucide-react";
import { IncidentList } from "@/components/dashboard/IncidentList";
import { LineCrossPanel } from "@/components/dashboard/LineCrossPanel";
import { LiveCameraPanel } from "@/components/dashboard/LiveCameraPanel";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { PpeStateDonut } from "@/components/dashboard/PpeStateDonut";
import { ProximityBanner } from "@/components/dashboard/ProximityBanner";
import { RawFramePanel } from "@/components/dashboard/RawFramePanel";
import { ZoneDensityBars } from "@/components/dashboard/ZoneDensityBars";
import { ZoneHeatmap } from "@/components/dashboard/ZoneHeatmap";
import { formatPercent } from "@/lib/utils";
import { useDashboardStore } from "@/store/useDashboardStore";

export function OverviewDashboard() {
  const data = useDashboardStore((s) => s.data);
  const metrics = useDashboardStore((s) => s.metrics);
  const liveCameras = useDashboardStore((s) => s.liveCameras);
  const dataSource = useDashboardStore((s) => s.dataSource);
  const realtimeEnabled = useDashboardStore((s) => s.realtimeEnabled);

  if (!data || !metrics) return null;

  const live = realtimeEnabled && dataSource === "live";
  const source = live ? "live" : "sample";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-4 p-4 md:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-cyan-300/80">Tổng quan nhà xưởng</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white md:text-3xl">
            Số người, bảo hộ và mật độ khu
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-400">
            Số liệu lấy từ camera AI. Cộng nhiều camera có thể đếm trùng một người.
            Hệ thống không nhận diện tên công nhân.
          </p>
        </div>
        <div className="rounded-lg border border-cyan-400/20 bg-cyan-400/5 px-3 py-2 text-xs text-cyan-100">
          Ca hiện tại: <span className="font-medium text-white">{metrics.currentShiftName ?? "—"}</span>
          {metrics.expectedHeadcount > 0 && (
            <>
              {" · "}định biên {metrics.expectedHeadcount} người (số kế hoạch, không phải số camera đếm)
            </>
          )}
        </div>
      </div>

      <ProximityBanner />

      {metrics.staleCameraCount > 0 && live && (
        <div className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-sm text-rose-100">
          {metrics.staleCameraCount} camera không gửi hình quá 15 giây.
        </div>
      )}

      {metrics.unmappedCameraCount > 0 && (
        <div className="rounded-lg border border-slate-400/30 bg-white/5 px-3 py-2 text-sm text-slate-200">
          {metrics.unmappedCameraCount} camera chưa gắn khu vực nên không tính vào mật độ khu.
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <MetricCard
          title="Người trên camera"
          value={metrics.liveOccupancy}
          subtitle={`${metrics.activeCameras} camera đang chạy. Cộng các camera có thể trùng người.`}
          icon={Users}
          accent="cyan"
          source={source}
        />
        <MetricCard
          title="Tỷ lệ đủ bảo hộ"
          value={formatPercent(metrics.safetyComplianceRate)}
          subtitle={`Chỉ tính người camera đã nhận ra mũ/găng. Mũ ${formatPercent(metrics.ppeHelmetRate)} · Găng ${formatPercent(metrics.ppeGloveRate)}`}
          icon={ShieldCheck}
          accent="emerald"
          source={source}
        />
        <MetricCard
          title="Thiếu bảo hộ"
          value={metrics.ppeMissing}
          subtitle={`${metrics.ppeUnknown} người chưa nhận ra mũ/găng · ${metrics.ppeWorn} người đủ bảo hộ`}
          icon={HardHat}
          accent="magenta"
          source={source}
        />
        <MetricCard
          title="Đi vào / đi ra"
          value={`${metrics.lineIn} / ${metrics.lineOut}`}
          subtitle="Tổng lượt qua vạch từ lúc camera chạy, không phải số người duy nhất"
          icon={Waypoints}
          accent="violet"
          source={source}
        />
        <MetricCard
          title="Khu đông quá mức"
          value={metrics.topZones.filter((z) => z.density > 1).length}
          subtitle="Số khu có nhiều người hơn sức chứa đã khai báo"
          icon={MapPin}
          accent="amber"
          source={source}
        />
        <MetricCard
          title="Đứng quá gần"
          value={metrics.proximityCount}
          subtitle="Cặp người trên cùng một camera, cách dưới 1 mét"
          icon={Radio}
          accent="rose"
          source={source}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <ZoneHeatmap floors={data.floors} zones={data.zones} />
        </div>
        <div className="xl:col-span-2">
          <PpeStateDonut
            worn={metrics.ppeWorn}
            missing={metrics.ppeMissing}
            unknown={metrics.ppeUnknown}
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
        <div className="xl:col-span-2">
          <LineCrossPanel cameras={liveCameras} />
        </div>
        <div className="xl:col-span-1">
          <LiveCameraPanel cameras={liveCameras} zones={data.zones} />
        </div>
      </div>

      <IncidentList incidents={data.incidents} zones={data.zones} />

      <RawFramePanel />
    </motion.div>
  );
}
