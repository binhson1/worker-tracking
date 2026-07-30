"use client";

import { Environment, OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { useDashboardStore } from "@/store/useDashboardStore";
import { HOLO } from "./constants";
import { LabRoom } from "./LabRoom";
import { FactoryFloor } from "./FactoryFloor";
import { HeaderBoard } from "./HeaderBoard";
import { AnalyticsPanel } from "./AnalyticsPanel";
import { FlowWaveform } from "./FlowWaveform";
import { ControlPad } from "./ControlPad";

function CameraSetup() {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(9.5, 8.2, 10.5);
    camera.near = 0.1;
    camera.far = 200;
    camera.updateProjectionMatrix();
  }, [camera]);
  return null;
}

/** Full holographic scene content bound to dashboard store. */
export function SceneContent() {
  const data = useDashboardStore((s) => s.data);
  const metrics = useDashboardStore((s) => s.metrics);

  if (!data || !metrics) return null;

  const onShift = metrics.attendance.present + metrics.attendance.onBreak;

  return (
    <>
      <color attach="background" args={[HOLO.bg]} />
      <fog attach="fog" args={[HOLO.bg, 28, 60]} />
      <ambientLight intensity={0.45} color="#1e2a3c" />
      <hemisphereLight args={["#6a8aad", "#0a0e14", 0.35]} />
      <directionalLight position={[6, 12, 4]} intensity={0.55} color="#c8d6e8" />
      <directionalLight position={[-8, 6, -6]} intensity={0.22} color="#4aa8ff" />
      <Environment preset="city" />

      <LabRoom />

      <group position={[-1.2, 0, 0.4]}>
        <FactoryFloor topZones={metrics.topZones} workers={data.workers} />
        <HeaderBoard
          siteName={data.meta.siteName}
          siteCode={data.meta.siteCode}
          workersOnShift={onShift}
          expected={metrics.expectedHeadcount}
          liveOccupancy={metrics.liveOccupancy}
          safetyRate={metrics.safetyComplianceRate}
        />
        {/* Chart cluster rotated 90° (Y) for presentation layout */}
        <group position={[6.8, 0.08, 0.4]} rotation={[0, Math.PI / 2, 0]}>
          <AnalyticsPanel
            attendance={metrics.attendance}
            hourly={data.hourlyMetrics}
            localOrigin
          />
        </group>
        <FlowWaveform hourly={data.hourlyMetrics} />
        <ControlPad />
      </group>

      {/* Free presentation orbit — no angle / room locks */}
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.06}
        enablePan
        enableZoom
        enableRotate
        target={[-0.4, 2.0, 0.6]}
        minDistance={4}
        maxDistance={40}
        autoRotate
        autoRotateSpeed={0.35}
      />
      <CameraSetup />
    </>
  );
}
