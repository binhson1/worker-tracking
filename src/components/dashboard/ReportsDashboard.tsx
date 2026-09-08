"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SourceBadge } from "@/components/dashboard/SourceBadge";
import { formatPercent, relativeTime } from "@/lib/utils";
import {
  alertStatusLabel,
  cameraLabel,
  ppeViolationLabel,
} from "@/lib/labels";
import { getApiUrl } from "@/lib/ws-config";
import { useDashboardStore } from "@/store/useDashboardStore";

interface PpeAlertRow {
  id: string;
  cameraId: string;
  trackId: string;
  violationType: string;
  startedAt: string;
  endedAt: string | null;
  open: boolean;
}

export function ReportsDashboard() {
  const metrics = useDashboardStore((s) => s.metrics);
  const liveCameras = useDashboardStore((s) => s.liveCameras);
  const [alerts, setAlerts] = useState<PpeAlertRow[]>([]);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`${getApiUrl()}/api/ppe-alerts`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { alerts: PpeAlertRow[] };
        if (!cancelled) {
          setAlerts(json.alerts ?? []);
          setApiError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setApiError(
            err instanceof Error ? err.message : "Không tải được nhật ký bảo hộ",
          );
        }
      }
    }
    void load();
    const id = window.setInterval(() => void load(), 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const liveMissing = liveCameras.flatMap((cam) => {
    if (cam.ppeMissing <= 0) return [];
    return [
      {
        id: `${cam.cameraId}-missing`,
        cameraId: cam.cameraId,
        trackId: `${cam.ppeMissing} người`,
        violationType: "missing",
        startedAt: cam.lastUpdated,
        endedAt: null,
        open: true,
      },
    ];
  });

  const rows = alerts.length > 0 ? alerts : liveMissing;
  const usingLiveFallback = alerts.length === 0 && liveMissing.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 p-4 md:p-6"
    >
      <div>
        <p className="text-xs font-medium text-rose-300/80">An toàn lao động</p>
        <h1 className="mt-1 text-2xl font-semibold text-white md:text-3xl">
          Nhật ký thiếu bảo hộ
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-400">
          Mỗi dòng là một lần camera thấy người thiếu mũ hoặc găng tay. Không có
          tên công nhân — chỉ biết camera nào và người thứ mấy trên hình.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Tỷ lệ đủ bảo hộ</CardTitle>
              <SourceBadge source="live" />
            </div>
            <CardDescription>
              Trong những người camera đã nhận ra mũ/găng.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-3xl tabular-nums text-emerald-300">
              {formatPercent(metrics?.safetyComplianceRate ?? null)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Thiếu / chưa nhận ra</CardTitle>
              <SourceBadge source="live" />
            </div>
            <CardDescription>
              Số người thiếu rõ ràng, rồi số người chưa thấy mũ/găng.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-3xl tabular-nums text-rose-300">
              {metrics?.ppeMissing ?? 0}
              <span className="text-lg text-slate-500">
                {" "}
                / {metrics?.ppeUnknown ?? 0}
              </span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Đi vào / đi ra</CardTitle>
              <SourceBadge source="live" />
            </div>
            <CardDescription>
              Tổng lượt qua vạch từ lúc camera chạy.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-3xl tabular-nums text-cyan-300">
              {metrics?.lineIn ?? 0}
              <span className="text-lg text-slate-500"> / {metrics?.lineOut ?? 0}</span>
            </p>
          </CardContent>
        </Card>
      </div>

      {apiError && (
        <p className="text-sm text-amber-200">
          Không tải được nhật ký đã lưu. Đang hiện số người thiếu bảo hộ trên
          hình hiện tại. Hệ thống không có tên nhân viên.
        </p>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Ai thiếu bảo hộ, ở camera nào</CardTitle>
            <SourceBadge source="live" />
          </div>
          <CardDescription>
            Số hiệu người (#…) do camera tự đánh dấu trên hình, không phải mã nhân
            viên. <span className="text-slate-300">Đang xảy ra</span> nghĩa là
            vẫn thấy thiếu bảo hộ. <span className="text-slate-300">Đã hết</span>{" "}
            nghĩa là không còn thấy thiếu — có thể đã đeo, ra khỏi khung hình,
            hoặc camera mất dấu người đó.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {usingLiveFallback && (
            <p className="text-sm text-slate-400">
              Chưa có nhật ký lưu lại. Đang đếm người thiếu bảo hộ trên hình
              hiện tại.
            </p>
          )}
          {rows.length === 0 && (
            <p className="text-sm text-slate-400">
              Không có lần thiếu mũ hoặc găng tay rõ ràng.
            </p>
          )}
          {rows.map((row) => {
            const isCountFallback = usingLiveFallback;
            return (
              <div
                key={row.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-rose-400/20 bg-rose-400/5 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white">
                    {cameraLabel(row.cameraId)}
                    {isCountFallback
                      ? ` · ${row.trackId}`
                      : ` · Người #${row.trackId}`}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-400">
                    {ppeViolationLabel(row.violationType)}
                    {" · bắt đầu "}
                    {relativeTime(row.startedAt)}
                  </p>
                </div>
                <span
                  className={
                    row.open
                      ? "shrink-0 rounded-md border border-rose-400/40 bg-rose-400/10 px-2 py-1 text-[12px] font-medium text-rose-200"
                      : "shrink-0 rounded-md border border-slate-500/40 bg-white/5 px-2 py-1 text-[12px] font-medium text-slate-300"
                  }
                >
                  {alertStatusLabel(row.open)}
                </span>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </motion.div>
  );
}
