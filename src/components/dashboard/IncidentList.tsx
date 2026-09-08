"use client";

import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SourceBadge } from "@/components/dashboard/SourceBadge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn, isSameMonth, relativeTime } from "@/lib/utils";
import type { IncidentRecord, ZoneInfo } from "@/types/dashboard";

interface IncidentListProps {
  incidents: IncidentRecord[];
  zones: ZoneInfo[];
}

const severityLabel = {
  low: "Nhẹ",
  medium: "Trung bình",
  high: "Cao",
  critical: "Nghiêm trọng",
};

const severityStyle = {
  low: "text-emerald-300 border-emerald-400/30 bg-emerald-400/10",
  medium: "text-amber-300 border-amber-400/30 bg-amber-400/10",
  high: "text-orange-300 border-orange-400/30 bg-orange-400/10",
  critical: "text-rose-300 border-rose-400/30 bg-rose-400/10",
};

export function IncidentList({ incidents, zones }: IncidentListProps) {
  const now = new Date();
  const inMonth = incidents.filter((i) => isSameMonth(i.occurredAt, now));
  const showingSample = inMonth.length === 0 && incidents.length > 0;
  const sorted = [...(showingSample ? incidents : inMonth)].sort(
    (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
  );

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Sự cố</CardTitle>
          <div className="flex items-center gap-2">
            <SourceBadge source={showingSample ? "sample" : "live"} />
            <ShieldAlert className="h-4 w-4 text-rose-300" />
          </div>
        </div>
        <CardDescription>
          Sự cố vận hành đã ghi nhận. Danh sách mẫu không phải ca hôm nay.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        {inMonth.length === 0 && (
          <p className="mb-3 text-sm text-slate-400">
            Chưa có sự cố trong tháng này.
            {showingSample ? " Danh sách dưới chỉ là dữ liệu mẫu, không phải ca hôm nay." : ""}
          </p>
        )}
        <ScrollArea className="h-[260px] pr-3">
          <ul className="space-y-2">
            {sorted.length === 0 && (
              <li className="text-sm text-slate-500">Không có bản ghi.</li>
            )}
            {sorted.map((inc) => {
              const zone = zones.find((z) => z.id === inc.zoneId);
              return (
                <li
                  key={inc.id}
                  className="rounded-lg border border-white/8 bg-white/[0.03] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {inc.resolved ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-amber-400" />
                      )}
                      <span className="font-mono text-[11px] text-cyan-200/80">{inc.id}</span>
                    </div>
                    <span
                      className={cn(
                        "rounded border px-1.5 py-0.5 text-[11px] font-medium",
                        severityStyle[inc.severity],
                      )}
                    >
                      {severityLabel[inc.severity]}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-200">{inc.description}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span>{inc.category}</span>
                    <span>·</span>
                    <span>{zone?.name ?? inc.zoneId}</span>
                    <span>·</span>
                    <span>{relativeTime(inc.occurredAt)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
