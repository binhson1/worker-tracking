"use client";

import { useFrame } from "@react-three/fiber";
import { RoundedBox, Text } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { HOLO, STORE } from "./constants";
import type { ZoneDensity, WorkerProfile } from "@/types";

function heatColor(t: number) {
  const c = new THREE.Color();
  if (t < 0.35) c.set(HOLO.cyan).lerp(new THREE.Color(HOLO.blue), t / 0.35);
  else if (t < 0.65)
    c.set(HOLO.purple).lerp(new THREE.Color(HOLO.magenta), (t - 0.35) / 0.3);
  else c.set(HOLO.orange).lerp(new THREE.Color(HOLO.hot), (t - 0.65) / 0.35);
  return c;
}

function zoneToLocal(zone: ZoneDensity, index: number): [number, number] {
  // Spread zones across store footprint from density list
  const cols = 3;
  const row = Math.floor(index / cols);
  const col = index % cols;
  const x = -STORE.w * 0.32 + col * (STORE.w * 0.32);
  const z = -STORE.d * 0.28 + row * (STORE.d * 0.32);
  return [x, z];
}

function TerraceHill({
  x,
  z,
  density,
}: {
  x: number;
  z: number;
  density: number;
}) {
  const layers = 10;
  const maxR = 0.55 + density * 0.9;
  const minR = maxR * 0.2;
  const stepY = 0.014;
  const sheet = 0.004;

  return (
    <group position={[x, 0.06, z]}>
      {Array.from({ length: layers }).map((_, L) => {
        const t = L / (layers - 1);
        const radiusX = maxR - t * (maxR - minR);
        const radiusZ = radiusX * 0.78;
        const col = heatColor(t);
        const opacity = 0.22 + t * 0.4;
        return (
          <mesh
            key={L}
            position={[0, L * stepY + sheet * 0.5, 0]}
            scale={[radiusX, 1, radiusZ]}
          >
            <cylinderGeometry args={[1, 1, sheet, 32]} />
            <meshBasicMaterial
              color={col}
              transparent
              opacity={opacity}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function Person({
  position,
  phase,
}: {
  position: [number, number, number];
  phase: number;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    ref.current.position.x = position[0] + Math.sin(t * 0.5 + phase) * 0.2;
    ref.current.position.z = position[2] + Math.cos(t * 0.4 + phase) * 0.15;
    ref.current.rotation.y = Math.sin(t * 0.5 + phase) * 0.4;
  });

  return (
    <group ref={ref} position={position}>
      <mesh position={[0, 0.45, 0]}>
        <capsuleGeometry args={[0.12, 0.35, 4, 8]} />
        <meshStandardMaterial color={HOLO.person} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <sphereGeometry args={[0.11, 12, 12]} />
        <meshStandardMaterial color={HOLO.person} roughness={0.9} />
      </mesh>
      <mesh position={[0.06, 0.9, 0.08]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshBasicMaterial color={HOLO.cyan} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Shelf({
  x,
  z,
  len,
  rotY = 0,
  label,
}: {
  x: number;
  z: number;
  len: number;
  rotY?: number;
  label?: string;
}) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <RoundedBox args={[len, 0.7, 0.38]} radius={0.04} position={[0, 0.45, 0]}>
        <meshStandardMaterial color="#dde3ee" roughness={0.7} />
      </RoundedBox>
      <mesh position={[0, 0.1, 0]}>
        <boxGeometry args={[len * 0.95, 0.1, 0.45]} />
        <meshStandardMaterial color="#c5ccd8" roughness={0.8} />
      </mesh>
      {label && (
        <Text
          position={[0, 0.85, 0.22]}
          fontSize={0.12}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
        >
          {label}
        </Text>
      )}
    </group>
  );
}

interface FactoryFloorProps {
  topZones: ZoneDensity[];
  workers: WorkerProfile[];
}

/** Single-floor factory cutaway + density terraces + worker silhouettes. */
export function FactoryFloor({ topZones, workers }: FactoryFloorProps) {
  const { w, d, wallH } = STORE;
  const t = 0.12;

  const presentWorkers = useMemo(
    () => workers.filter((wk) => wk.status === "present" || wk.status === "break").slice(0, 14),
    [workers],
  );

  const peoplePositions = useMemo(() => {
    return presentWorkers.map((wk, i) => {
      const zoneIdx = Math.max(
        0,
        topZones.findIndex((z) => z.zoneId === wk.zoneId),
      );
      const [zx, zz] = zoneToLocal(
        topZones[zoneIdx] ?? {
          zoneId: "",
          zoneName: "",
          floorId: "",
          floorName: "",
          occupancy: 1,
          capacity: 1,
          density: 0.3,
        },
        zoneIdx >= 0 ? zoneIdx : i % 6,
      );
      const ox = ((i % 3) - 1) * 0.35;
      const oz = (Math.floor(i / 3) % 3) * 0.25 - 0.25;
      return {
        id: wk.id,
        pos: [zx + ox, 0.04, zz + oz] as [number, number, number],
        phase: i * 0.9,
      };
    });
  }, [presentWorkers, topZones]);

  return (
    <group position={[0, 0.02, 0]}>
      {/* Floor */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[w, 0.08, d]} />
        <meshStandardMaterial color={HOLO.floor} roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]}>
        <planeGeometry args={[w * 0.98, d * 0.98]} />
        <meshStandardMaterial
          color="#151a22"
          transparent
          opacity={0.55}
          metalness={0.5}
          roughness={0.35}
        />
      </mesh>

      {/* Low perimeter walls */}
      <mesh position={[0, wallH / 2, -d / 2]}>
        <boxGeometry args={[w, wallH, t]} />
        <meshStandardMaterial color={HOLO.wall} roughness={0.75} />
      </mesh>
      <mesh position={[-w * 0.22, wallH / 2, d / 2]}>
        <boxGeometry args={[w * 0.55, wallH, t]} />
        <meshStandardMaterial color={HOLO.wall} roughness={0.75} />
      </mesh>
      <mesh position={[-w / 2, wallH / 2, 0]}>
        <boxGeometry args={[t, wallH, d]} />
        <meshStandardMaterial color={HOLO.wall} roughness={0.75} />
      </mesh>
      <mesh position={[w / 2, wallH / 2, -d * 0.1]}>
        <boxGeometry args={[t, wallH, d * 0.7]} />
        <meshStandardMaterial color={HOLO.wall} roughness={0.75} />
      </mesh>
      <mesh position={[-1.2, wallH * 0.45, -0.6]}>
        <boxGeometry args={[t * 0.9, wallH * 0.9, d * 0.45]} />
        <meshStandardMaterial color={HOLO.wall} roughness={0.75} />
      </mesh>

      <Shelf x={-2.6} z={-1.3} len={2.4} label="A1" />
      <Shelf x={-2.6} z={0.5} len={2.2} />
      <Shelf x={0.4} z={-1.4} len={2.6} label="QC" />
      <Shelf x={2.8} z={-0.8} len={1.8} rotY={Math.PI / 2} />
      <Shelf x={1.6} z={1.3} len={2.0} label="PKG" />

      {/* Density terraces from topZones */}
      {topZones.slice(0, 6).map((zone, i) => {
        const [x, z] = zoneToLocal(zone, i);
        return (
          <TerraceHill
            key={zone.zoneId}
            x={x}
            z={z}
            density={Math.min(1, Math.max(0.15, zone.density))}
          />
        );
      })}

      {peoplePositions.map((p) => (
        <Person key={p.id} position={p.pos} phase={p.phase} />
      ))}

      {/* Base hologram frame */}
      <RoundedBox args={[11.2, 0.1, 7.2]} radius={0.1} position={[0, -0.06, 0]}>
        <meshPhysicalMaterial
          color="#0a1528"
          transparent
          opacity={0.4}
          transmission={0.7}
          roughness={0.15}
          thickness={0.3}
        />
      </RoundedBox>
    </group>
  );
}
