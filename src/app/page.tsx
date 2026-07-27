"use client";

import { OverviewDashboard } from "@/components/dashboard/OverviewDashboard";
import { useDashboardStore } from "@/store/useDashboardStore";
import { useEffect } from "react";

export default function OverviewPage() {
  const setViewMode = useDashboardStore((s) => s.setViewMode);
  const setActiveRoute = useDashboardStore((s) => s.setActiveRoute);

  useEffect(() => {
    setViewMode("2d");
    setActiveRoute("overview");
  }, [setViewMode, setActiveRoute]);

  return <OverviewDashboard />;
}
