"use client";

import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn, relativeTime } from "@/lib/utils";
import type { IncidentRecord, ZoneInfo } from "@/types/dashboard";

interface IncidentListProps {
  incidents: IncidentRecord[];
  zones: ZoneInfo[];
}

const severityStyle = {
  low: "text-emerald-300 border-emerald-400/30 bg-emerald-400/10",
  medium: "text-amber-300 border-amber-400/30 bg-amber-400/10",
  high: "text-orange-300 border-orange-400/30 bg-orange-400/10",
  critical: "text-rose-300 border-rose-400/30 bg-rose-400/10",
};

export function IncidentList({ incidents, zones }: IncidentListProps) {
  const sorted = [...incidents].sort(
    (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
  );

  return (
    <Card className="h-full">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Sự cố gần đây</CardTitle>
        <ShieldAlert className="h-4 w-4 text-rose-300" />
      </CardHeader>
      <CardContent className="pt-0">
        <ScrollArea className="h-[300px] pr-3">
          <ul className="space-y-2">
            {sorted.map((inc) => {
              const zone = zones.find((z) => z.id === inc.zoneId);
              return (
                <li
                  key={inc.id}
                  className="rounded-lg border border-white/8 bg-white/[0.03] p-3 transition hover:border-white/15 hover:bg-white/[0.05]"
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
                        "rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase",
                        severityStyle[inc.severity],
                      )}
                    >
                      {inc.severity}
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
