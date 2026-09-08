"use client";

import { useFrame } from "@react-three/fiber";
import { RoundedBox, Text } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { HOLO } from "./constants";
import { FONT_VI } from "@/lib/fonts-3d";
import type { HourlyMetric } from "@/types";

interface FlowWaveformProps {
  hourly: HourlyMetric[];
}

/** Floating multi-line ribbons driven by hourly present counts. */
export function FlowWaveform({ hourly }: FlowWaveformProps) {
  const groupRef = useRef<THREE.Group>(null);
  const meshesRef = useRef<THREE.Mesh[]>([]);
  const waveTick = useRef(0);

  const series = useMemo(() => {
    const values =
      hourly.length > 0
        ? hourly.map((h) => h.present)
        : [8, 12, 15, 18, 20, 16, 14, 17, 19, 13, 10, 9];
    const max = Math.max(...values, 1);
    return values.map((v) => v / max);
  }, [hourly]);

  const waveMeta = useMemo(
    () =>
      [0, 1, 2, 3].map((w) => ({
        phase: w * 0.85,
        ampY: 0.4 + w * 0.08,
        ampZ: 0.35 + w * 0.1,
        baseY: 0.35 + w * 0.28,
        speed: 1.1 + w * 0.12,
        radius: 0.028 + w * 0.007,
        color: [HOLO.cyan, HOLO.magenta, HOLO.purple, HOLO.pink][w],
      })),
    [],
  );

  const initialGeos = useMemo(() => {
    return waveMeta.map((meta, w) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 64; i++) {
        const u = i / 64;
        const x = -5 + u * 10;
        const sample = series[Math.min(series.length - 1, Math.floor(u * (series.length - 1)))] ?? 0.5;
        const y =
          meta.baseY +
          Math.sin(u * Math.PI * 3 + w) * meta.ampY * (0.6 + sample * 0.5);
        const z = Math.sin(u * Math.PI * 2.2 + w * 0.7) * meta.ampZ + (w - 1.5) * 0.16;
        pts.push(new THREE.Vector3(x, y, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      return new THREE.TubeGeometry(curve, 180, meta.radius, 10, false);
    });
  }, [waveMeta, series]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.position.y = 0.35 + Math.sin(t * 0.7) * 0.06;
    }
    waveTick.current += 1;
    if (waveTick.current % 2 !== 0) return;

    waveMeta.forEach((meta, w) => {
      const mesh = meshesRef.current[w];
      if (!mesh) return;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 64; i++) {
        const u = i / 64;
        const x = -5 + u * 10;
        const sample =
          series[Math.min(series.length - 1, Math.floor(u * (series.length - 1)))] ?? 0.5;
        const y =
          meta.baseY +
          Math.sin(u * Math.PI * 3.2 + t * meta.speed + meta.phase) *
            meta.ampY *
            (0.55 + sample * 0.55) +
          Math.sin(u * Math.PI * 5.5 + t * 1.7 + meta.phase) * 0.14;
        const z =
          Math.sin(u * Math.PI * 2.4 + t * meta.speed * 0.85 + meta.phase) * meta.ampZ +
          (w - 1.5) * 0.16;
        pts.push(new THREE.Vector3(x, y, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      mesh.geometry.dispose();
      mesh.geometry = new THREE.TubeGeometry(curve, 160, meta.radius, 8, false);
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.75 + Math.sin(t * 1.4 + meta.phase) * 0.12;
    });
  });

  return (
    <group position={[0.2, 0.1, 5.6]}>
      <RoundedBox args={[11.5, 0.08, 2.6]} radius={0.08} position={[0, 0.04, 0]}>
        <meshPhysicalMaterial
          color="#c8e4f5"
          transparent
          opacity={0.28}
          transmission={0.85}
          roughness={0.2}
        />
      </RoundedBox>
      <Text
        position={[-3.2, 0.1, -1.05]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.16}
        font={FONT_VI}
        color="#a5f3fc"
        anchorX="left"
      >
        LUỒNG LAO ĐỘNG (Theo giờ)
      </Text>
      <group ref={groupRef} position={[0, 0.35, 0]}>
        {waveMeta.map((meta, w) => (
          <mesh
            key={w}
            ref={(el) => {
              if (el) meshesRef.current[w] = el;
            }}
            geometry={initialGeos[w]}
          >
            <meshStandardMaterial
              color={meta.color}
              emissive={meta.color}
              emissiveIntensity={3.8}
              transparent
              opacity={0.85}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
