"use client";

import { useEffect, useState } from "react";
import { useDashboardStore } from "@/store/useDashboardStore";

/** Bootstraps worker data + offline realtime simulation loop. */
export function useRealtimeData() {
  const loadData = useDashboardStore((s) => s.loadData);
  const tickSimulation = useDashboardStore((s) => s.tickSimulation);
  const data = useDashboardStore((s) => s.data);
  const loading = useDashboardStore((s) => s.loading);
  const error = useDashboardStore((s) => s.error);
  const lastTickAt = useDashboardStore((s) => s.lastTickAt);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!data) return;
    const interval = data.meta.simulationIntervalMs || 7000;
    const id = window.setInterval(() => tickSimulation(), interval);
    return () => window.clearInterval(id);
  }, [data, tickSimulation]);

  return { loading, error, lastTickAt, data };
}
