"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SourceBadge } from "@/components/dashboard/SourceBadge";
import { formatPercent } from "@/lib/utils";

interface PpeStateDonutProps {
  worn: number;
  missing: number;
  unknown: number;
  safetyRate: number | null;
  helmetRate: number | null;
  gloveRate: number | null;
}

export function PpeStateDonut({
  worn,
  missing,
  unknown,
  safetyRate,
  helmetRate,
  gloveRate,
}: PpeStateDonutProps) {
  const total = worn + missing + unknown;
  const slices = [
    { name: "Đủ bảo hộ", value: worn, color: "#34d399" },
    { name: "Thiếu bảo hộ", value: missing, color: "#fb7185" },
    { name: "Chưa nhận ra", value: unknown, color: "#94a3b8" },
  ].filter((s) => s.value > 0);

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Bảo hộ trên hình hiện tại</CardTitle>
          <SourceBadge source="live" />
        </div>
        <CardDescription>
          «Chưa nhận ra» không phải vi phạm — camera chưa thấy mũ hoặc găng trên người đó.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="font-mono text-3xl tabular-nums text-white">
          {formatPercent(safetyRate)}
          <span className="ml-2 font-sans text-sm font-normal text-slate-500">
            người đã nhận ra mũ/găng
          </span>
        </p>
        <p className="mt-1 text-sm text-slate-400">
          Mũ {formatPercent(helmetRate)} · Găng {formatPercent(gloveRate)} · Tổng {total} người
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {slices.length === 0 && (
            <p className="col-span-3 text-sm text-slate-500">Chưa có người trên camera.</p>
          )}
          {slices.map((s) => (
            <div
              key={s.name}
              className="rounded-lg border border-white/8 bg-white/[0.03] px-3 py-2"
            >
              <p className="text-[12px] text-slate-400">{s.name}</p>
              <p className="mt-1 font-mono text-lg tabular-nums" style={{ color: s.color }}>
                {s.value}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
