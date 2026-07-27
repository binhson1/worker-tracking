"use client";

import { motion } from "framer-motion";
import { Download } from "lucide-react";
import { IncidentList } from "@/components/dashboard/IncidentList";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPercent } from "@/lib/utils";
import { useDashboardStore } from "@/store/useDashboardStore";

export function ReportsDashboard() {
  const data = useDashboardStore((s) => s.data);
  const metrics = useDashboardStore((s) => s.metrics);
  if (!data || !metrics) return null;

  const nonCompliant = data.workers.filter(
    (w) => w.status === "present" && !w.ppeCompliant,
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 p-4 md:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-rose-300/70">
            Compliance reports
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-white md:text-3xl">
            Incidents & PPE Audit
          </h1>
        </div>
        <Button variant="outline" size="sm">
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Safety rate</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-3xl text-emerald-300">
              {formatPercent(metrics.safetyComplianceRate)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Incidents today / month</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-3xl text-rose-300">
              {metrics.incidentsToday}
              <span className="text-lg text-slate-500"> / {metrics.incidentsMonth}</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>PPE non-compliant</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-3xl text-fuchsia-300">{nonCompliant.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <IncidentList incidents={data.incidents} zones={data.zones} />
        <Card>
          <CardHeader>
            <CardTitle>PPE violations (live roster)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {nonCompliant.length === 0 && (
              <p className="text-sm text-slate-400">Không có vi phạm PPE hiện tại.</p>
            )}
            {nonCompliant.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between rounded-lg border border-rose-400/20 bg-rose-400/5 px-3 py-2"
              >
                <div>
                  <p className="text-sm text-white">{w.name}</p>
                  <p className="text-xs text-slate-400">
                    {w.role} · {w.zoneId}
                  </p>
                </div>
                <span className="font-mono text-[10px] uppercase text-rose-300">PPE fail</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );
}
