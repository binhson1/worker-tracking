"use client";

import { useEffect } from "react";
import { AnalyticsDashboard } from "@/components/dashboard/AnalyticsDashboard";
import { useDashboardStore } from "@/store/useDashboardStore";

export default function AnalyticsPage() {
  const setActiveRoute = useDashboardStore((s) => s.setActiveRoute);
  const setViewMode = useDashboardStore((s) => s.setViewMode);

  useEffect(() => {
    setActiveRoute("analytics");
    setViewMode("2d");
  }, [setActiveRoute, setViewMode]);

  return <AnalyticsDashboard />;
}
