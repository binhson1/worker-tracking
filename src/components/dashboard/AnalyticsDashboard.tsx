"use client";

import { useEffect, useState } from "react";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SourceBadge } from "@/components/dashboard/SourceBadge";
import { getApiUrl } from "@/lib/ws-config";

interface OccupancyHour {
  bucket: string;
  cameraId: string;
  avgOccupancy: number;
  peakOccupancy: number;
}

interface PpeHour {
  bucket: string;
  cameraId: string;
  worn: number;
  missing: number;
  unknown: number;
  known: number;
  complianceRate: number | null;
}

interface LineHour {
  bucket: string;
  cameraId: string;
  direction: "in" | "out";
  count: number;
}

function hourLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AnalyticsDashboard() {
  const [occupancy, setOccupancy] = useState<OccupancyHour[]>([]);
  const [ppe, setPpe] = useState<PpeHour[]>([]);
  const [lines, setLines] = useState<LineHour[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const base = getApiUrl();
        const [occRes, ppeRes, lineRes] = await Promise.all([
          fetch(`${base}/api/stats/occupancy`, { cache: "no-store" }),
          fetch(`${base}/api/stats/ppe`, { cache: "no-store" }),
          fetch(`${base}/api/stats/line-cross`, { cache: "no-store" }),
        ]);
        if (!occRes.ok || !ppeRes.ok || !lineRes.ok) {
          throw new Error("Không tải được thống kê");
        }
        const occJson = (await occRes.json()) as { hourly: OccupancyHour[] };
        const ppeJson = (await ppeRes.json()) as { hourly: PpeHour[] };
        const lineJson = (await lineRes.json()) as { hourly: LineHour[] };
        if (cancelled) return;
        setOccupancy(occJson.hourly ?? []);
        setPpe(ppeJson.hourly ?? []);
        setLines(lineJson.hourly ?? []);
        setEmpty(
          (occJson.hourly?.length ?? 0) === 0 &&
            (ppeJson.hourly?.length ?? 0) === 0 &&
            (lineJson.hourly?.length ?? 0) === 0,
        );
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Không tải được thống kê PostgreSQL",
          );
        }
      }
    }
    void load();
    const id = window.setInterval(() => void load(), 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const occByBucket = new Map<string, { avg: number; peak: number }>();
  for (const row of occupancy) {
    const prev = occByBucket.get(row.bucket) ?? { avg: 0, peak: 0 };
    occByBucket.set(row.bucket, {
      avg: prev.avg + row.avgOccupancy,
      peak: Math.max(prev.peak, row.peakOccupancy),
    });
  }
  const occChart = [...occByBucket.entries()].map(([bucket, v]) => ({
    label: hourLabel(bucket),
    avg: Math.round(v.avg * 10) / 10,
    peak: v.peak,
  }));

  const ppeByBucket = new Map<
    string,
    { worn: number; missing: number; unknown: number }
  >();
  for (const row of ppe) {
    const prev = ppeByBucket.get(row.bucket) ?? {
      worn: 0,
      missing: 0,
      unknown: 0,
    };
    ppeByBucket.set(row.bucket, {
      worn: prev.worn + row.worn,
      missing: prev.missing + row.missing,
      unknown: prev.unknown + row.unknown,
    });
  }
  const ppeChart = [...ppeByBucket.entries()].map(([bucket, v]) => ({
    label: hourLabel(bucket),
    ...v,
  }));

  const lineByBucket = new Map<string, { in: number; out: number }>();
  for (const row of lines) {
    const prev = lineByBucket.get(row.bucket) ?? { in: 0, out: 0 };
    prev[row.direction] += row.count;
    lineByBucket.set(row.bucket, prev);
  }
  const lineChart = [...lineByBucket.entries()].map(([bucket, v]) => ({
    label: hourLabel(bucket),
    in: v.in,
    out: v.out,
  }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 p-4 md:p-6"
    >
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-violet-300/80">24 giờ gần nhất</p>
          <h1 className="mt-1 text-2xl font-semibold text-white md:text-3xl">
            Số người, bảo hộ và lượt qua vạch
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-400">
            Biểu đồ lấy từ dữ liệu đã lưu. Cộng nhiều camera có thể đếm trùng một người.
          </p>
        </div>
        <SourceBadge source="live" />
      </div>

      {error && (
        <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">
          {error}. Hãy bật phần mềm và bấm «Kết nối camera», đợi vài phút để có số liệu.
        </p>
      )}
      {empty && !error && (
        <p className="text-sm text-slate-400">
          Chưa có số liệu lưu lại. Kết nối camera rồi đợi hệ thống ghi từng giây.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Số người theo giờ</CardTitle>
            <CardDescription>
              Trung bình và đỉnh. Cộng tất cả camera — có thể trùng người.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={occChart} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} tickLine={false} />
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
                <Bar dataKey="avg" name="Trung bình" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                <Bar dataKey="peak" name="Cao nhất" fill="#a78bfa" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bảo hộ theo giờ</CardTitle>
            <CardDescription>
              Đủ bảo hộ, thiếu rõ ràng, hoặc camera chưa nhận ra mũ/găng.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ppeChart} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} tickLine={false} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(2,6,23,0.92)",
                    border: "1px solid rgba(52,211,153,0.35)",
                    borderRadius: 8,
                    fontSize: 12,
                    color: "#e2e8f0",
                  }}
                />
                <Legend />
                <Bar dataKey="worn" name="Đủ bảo hộ" fill="#34d399" stackId="ppe" radius={[0, 0, 0, 0]} />
                <Bar dataKey="missing" name="Thiếu" fill="#fb7185" stackId="ppe" />
                <Bar dataKey="unknown" name="Chưa nhận ra" fill="#64748b" stackId="ppe" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
            <CardTitle>Lượt đi vào / đi ra theo giờ</CardTitle>
        </CardHeader>
        <CardContent className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={lineChart} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} tickLine={false} />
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
              <Bar dataKey="in" name="Đi vào" fill="#22d3ee" radius={[6, 6, 0, 0]} />
              <Bar dataKey="out" name="Đi ra" fill="#e879f9" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </motion.div>
  );
}
