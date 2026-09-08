"use client";

import { RoundedBox, Text } from "@react-three/drei";
import { HOLO } from "./constants";
import { FONT_VI } from "@/lib/fonts-3d";

function ClearPanel({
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
        thickness={0.15}
        transparent
        opacity={0.28}
        envMapIntensity={0.3}
      />
    </RoundedBox>
  );
}

interface HeaderBoardProps {
  siteName: string;
  siteCode: string;
  liveOccupancy: number;
  activeCameras: number;
  safetyRate: number | null;
}

export function HeaderBoard({
  siteName,
  siteCode,
  liveOccupancy,
  activeCameras,
  safetyRate,
}: HeaderBoardProps) {
  const metrics = [
    {
      title: "SỐ NGƯỜI",
      value: String(liveOccupancy),
      color: HOLO.cyan,
      x: -3.4,
    },
    {
      title: "CAMERA",
      value: String(activeCameras),
      color: HOLO.purple,
      x: 0,
    },
    {
      title: "ĐỦ BẢO HỘ",
      value: safetyRate == null ? "--" : `${Math.round(safetyRate)}%`,
      color: HOLO.magenta,
      x: 3.4,
    },
  ];

  return (
    <group position={[-0.4, 5.15, -3.35]} rotation={[-0.14, 0.04, 0]}>
      <ClearPanel args={[10.8, 1.85, 0.16]} />
      <Text
        position={[0, 0.58, 0.14]}
        fontSize={0.22}
        font={FONT_VI}
        color="#eaf6ff"
        anchorX="center"
        anchorY="middle"
        maxWidth={10}
        renderOrder={5}
      >
        {`${siteName.toUpperCase()}  |  ${siteCode}`}
      </Text>
      <mesh position={[0, 0.28, 0.13]}>
        <boxGeometry args={[9.6, 0.02, 0.04]} />
        <meshBasicMaterial
          color={HOLO.cyan}
          transparent
          opacity={0.35}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {metrics.map((m) => (
        <group key={m.title} position={[m.x, -0.35, 0.14]}>
          <RoundedBox args={[0.28, 0.28, 0.06]} radius={0.04} position={[-1.05, 0.22, 0.02]}>
            <meshStandardMaterial
              color={m.color}
              emissive={m.color}
              emissiveIntensity={2.5}
              toneMapped={false}
            />
          </RoundedBox>
          <Text
            position={[0.15, 0.28, 0.02]}
            fontSize={0.11}
            font={FONT_VI}
            color="#7dd3fc"
            anchorX="center"
            anchorY="middle"
          >
            {m.title}
          </Text>
          <Text
            position={[0.15, -0.08, 0.02]}
            fontSize={0.32}
            font={FONT_VI}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
          >
            {m.value}
          </Text>
        </group>
      ))}
    </group>
  );
}
