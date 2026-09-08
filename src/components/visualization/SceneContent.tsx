"use client";

import { Environment, OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, ChromaticAberration } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { peopleFromFrames } from "@/lib/data-processor";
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

function IdleAutoRotate({
  enabled,
  onInteraction,
}: {
  enabled: boolean;
  onInteraction: () => void;
}) {
  const { controls } = useThree();
  useEffect(() => {
    const ctrl = controls as unknown as {
      addEventListener?: (type: string, fn: () => void) => void;
      removeEventListener?: (type: string, fn: () => void) => void;
      autoRotate?: boolean;
    } | null;
    if (!ctrl?.addEventListener) return;
    const handleStart = () => onInteraction();
    ctrl.addEventListener("start", handleStart);
    ctrl.addEventListener("end", handleStart);
    return () => {
      ctrl.removeEventListener?.("start", handleStart);
      ctrl.removeEventListener?.("end", handleStart);
    };
  }, [controls, onInteraction]);

  useEffect(() => {
    const ctrl = controls as unknown as { autoRotate?: boolean } | null;
    if (ctrl) ctrl.autoRotate = enabled;
  }, [controls, enabled]);

  return null;
}

/** Mild chromatic aberration matching the HTML prototype. */
function ChromaAberrationPass() {
  return (
    <ChromaticAberration
      blendFunction={BlendFunction.NORMAL}
      offset={new THREE.Vector2(0.0018, 0.0018)}
      radialModulation={false}
      modulationOffset={0}
    />
  );
}

/** Full holographic scene content bound to dashboard store. */
export function SceneContent() {
  const data = useDashboardStore((s) => s.data);
  const metrics = useDashboardStore((s) => s.metrics);
  const latestFrames = useDashboardStore((s) => s.latestFrames);
  const [autoRotate, setAutoRotate] = useState(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const bumpIdle = useCallback(() => {
    setAutoRotate(false);
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setAutoRotate(true), 2500);
  }, []);

  useEffect(() => {
    idleTimer.current = setTimeout(() => setAutoRotate(true), 2500);
    return () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, []);

  if (!data || !metrics) return null;

  const people = peopleFromFrames(Object.values(latestFrames));

  return (
    <>
      <color attach="background" args={[HOLO.bg]} />
      <fog attach="fog" args={[HOLO.bg, 22, 48]} />
      <ambientLight intensity={0.45} color="#1e2a3c" />
      <hemisphereLight args={["#6a8aad", "#0a0e14", 0.35]} />
      <directionalLight position={[6, 12, 4]} intensity={0.55} color="#c8d6e8" />
      <directionalLight position={[-8, 6, -6]} intensity={0.22} color="#4aa8ff" />
      <pointLight position={[0, 4, 0]} intensity={6} distance={40} decay={2} color="#3d7ea6" />
      <Environment preset="warehouse" environmentIntensity={0.55} />

      <LabRoom />

      <group position={[-1.2, 0, 0.4]}>
        <FactoryFloor topZones={metrics.topZones} people={people} />
        <HeaderBoard
          siteName={data.meta.siteName}
          siteCode={data.meta.siteCode}
          liveOccupancy={metrics.liveOccupancy}
          activeCameras={metrics.activeCameras}
          safetyRate={metrics.safetyComplianceRate}
        />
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

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.06}
        enablePan
        enableZoom
        enableRotate
        target={[-0.4, 2.4, 0.6]}
        minDistance={1.5}
        maxDistance={45}
        autoRotate={autoRotate}
        autoRotateSpeed={0.35}
      />
      <IdleAutoRotate enabled={autoRotate} onInteraction={bumpIdle} />
      <CameraSetup />

      <EffectComposer multisampling={0}>
        <Bloom
          intensity={0.55}
          luminanceThreshold={0.15}
          luminanceSmoothing={0.9}
          mipmapBlur
          radius={0.85}
        />
        <ChromaAberrationPass />
      </EffectComposer>
    </>
  );
}
