"use client";

import { useEffect } from "react";
import { ReportsDashboard } from "@/components/dashboard/ReportsDashboard";
import { useDashboardStore } from "@/store/useDashboardStore";

export default function ReportsPage() {
  const setActiveRoute = useDashboardStore((s) => s.setActiveRoute);
  const setViewMode = useDashboardStore((s) => s.setViewMode);

  useEffect(() => {
    setActiveRoute("reports");
    setViewMode("2d");
  }, [setActiveRoute, setViewMode]);

  return <ReportsDashboard />;
}
