"use client";

import { useFrame } from "@react-three/fiber";
import { RoundedBox, Text } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { ATTENDANCE_COLORS, HOLO } from "./constants";
import { FONT_VI } from "@/lib/fonts-3d";
import type { AttendanceBreakdown, HourlyMetric } from "@/types";

function ClearTray({
  args,
  position,
}: {
  args: [number, number, number];
  position?: [number, number, number];
}) {
  return (
    <RoundedBox args={args} radius={0.1} position={position}>
      <meshPhysicalMaterial
        color="#c8e4f5"
        metalness={0}
        roughness={0.2}
        transmission={0.9}
        thickness={0.12}
        transparent
        opacity={0.28}
      />
    </RoundedBox>
  );
}

interface AnalyticsPanelProps {
  attendance: AttendanceBreakdown;
  hourly: HourlyMetric[];
  /** When true, panel sits at local (0,0,0) — parent supplies world pose. */
  localOrigin?: boolean;
}

/** Flat shared tray: attendance donut (left) + hourly bars (right). */
export function AnalyticsPanel({
  attendance,
  hourly,
  localOrigin = false,
}: AnalyticsPanelProps) {
  const donutRef = useRef<THREE.Group>(null);
  const barsRef = useRef<THREE.Group>(null);

  const segments = useMemo(() => {
    const raw = [
      { key: "present", label: "Có mặt", value: attendance.present, color: ATTENDANCE_COLORS.present },
      { key: "absent", label: "Vắng", value: attendance.absent, color: ATTENDANCE_COLORS.absent },
      { key: "onLeave", label: "Nghỉ phép", value: attendance.onLeave, color: ATTENDANCE_COLORS.onLeave },
      { key: "onBreak", label: "Nghỉ giữa ca", value: attendance.onBreak, color: ATTENDANCE_COLORS.onBreak },
    ].filter((s) => s.value > 0);
    const total = raw.reduce((a, s) => a + s.value, 0) || 1;
    return raw.map((s) => ({ ...s, pct: s.value / total }));
  }, [attendance]);

  const barValues = useMemo(() => {
    const src = hourly.length
      ? hourly
      : Array.from({ length: 12 }, (_, i) => ({
          hour: `${i}`,
          present: 10,
          productivity: 50 + i * 3,
          safetyRate: 80,
          incidents: 0,
        }));
    return src.slice(0, 12).map((h) => Math.max(0.15, h.productivity / 100));
  }, [hourly]);

  const donutMeshes = useMemo(() => {
    let start = 0;
    return segments.map((seg) => {
      const angle = seg.pct * Math.PI * 2;
      const shape = new THREE.Shape();
      const R = 0.9;
      const r = 0.62;
      shape.absarc(0, 0, R, start, start + angle, false);
      shape.absarc(0, 0, r, start + angle, start, true);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.018,
        bevelSegments: 2,
        curveSegments: 28,
      });
      start += angle;
      return { geo, color: seg.color, key: seg.key };
    });
  }, [segments]);

  useFrame(({ clock }, dt) => {
    if (donutRef.current) donutRef.current.rotation.z += dt * 0.15;
    if (barsRef.current) {
      const t = clock.elapsedTime;
      barsRef.current.children.forEach((bar, i) => {
        const s = 1 + Math.sin(t * 2 + i * 0.4) * 0.04;
        bar.scale.y = s;
      });
    }
  });

  return (
    <group position={localOrigin ? [0, 0, 0] : [6.8, 0.08, 0.4]}>
      <ClearTray args={[7.6, 0.08, 3.6]} position={[0, 0.04, 0]} />

      <Text
        position={[-1.85, 0.12, -1.45]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.14}
        font={FONT_VI}
        color="#9ae6ff"
        anchorX="center"
      >
        CHẤM CÔNG
      </Text>

      <group ref={donutRef} position={[-1.85, 0.55, 0.05]} rotation={[-0.35, 0, 0]}>
        {donutMeshes.map((m) => (
          <mesh key={m.key} geometry={m.geo}>
            <meshStandardMaterial
              color={m.color}
              emissive={m.color}
              emissiveIntensity={2.8}
              transparent
              opacity={0.92}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      {segments.map((seg, i) => (
        <group key={seg.key}>
          <Text
            position={[-1.55, 0.12, 1.0 + i * 0.26]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.11}
            font={FONT_VI}
            color="#ffffff"
            anchorX="left"
          >
            {`${seg.label} ${Math.round(seg.pct * 100)}%`}
          </Text>
          <mesh position={[-2.75, 0.16, 1.0 + i * 0.26]}>
            <sphereGeometry args={[0.06, 12, 12]} />
            <meshStandardMaterial
              color={seg.color}
              emissive={seg.color}
              emissiveIntensity={3}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      <mesh position={[0.15, 0.1, 0]}>
        <boxGeometry args={[0.03, 0.04, 3.0]} />
        <meshBasicMaterial color={HOLO.cyan} transparent opacity={0.25} depthWrite={false} />
      </mesh>

      <Text
        position={[2.0, 0.12, -1.45]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.14}
        font={FONT_VI}
        color="#c4b5fd"
        anchorX="center"
      >
        NĂNG SUẤT THEO GIỜ
      </Text>

      <group ref={barsRef} position={[0.7, 0.1, 0.35]}>
        {barValues.map((v, i) => {
          const bh = 0.28 + v * 1.25;
          const colors = [HOLO.blue, HOLO.purple, HOLO.pink];
          return (
            <group key={i} position={[i * 0.24, 0, 0]}>
              {[0, 1, 2].map((s) => {
                const sh = bh / 3;
                return (
                  <RoundedBox
                    key={s}
                    args={[0.17, sh * 0.96, 0.17]}
                    radius={0.02}
                    position={[0, sh * (s + 0.5), 0]}
                  >
                    <meshStandardMaterial
                      color={colors[s]}
                      emissive={colors[s]}
                      emissiveIntensity={2.5 + s * 0.6}
                      toneMapped={false}
                    />
                  </RoundedBox>
                );
              })}
            </group>
          );
        })}
      </group>
    </group>
  );
}
