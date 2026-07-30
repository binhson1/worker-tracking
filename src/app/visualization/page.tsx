"use client";

import { useEffect } from "react";
import { HolographicScene } from "@/components/visualization/HolographicScene";
import { useDashboardStore } from "@/store/useDashboardStore";

export default function VisualizationPage() {
  const setActiveRoute = useDashboardStore((s) => s.setActiveRoute);
  const setViewMode = useDashboardStore((s) => s.setViewMode);

  useEffect(() => {
    setActiveRoute("visualization");
    setViewMode("3d");
  }, [setActiveRoute, setViewMode]);

  return <HolographicScene />;
}
