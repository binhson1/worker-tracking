"use client";

import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { HOLO } from "./constants";

const ICON_PATHS: Record<string, string[]> = {
  home: ["M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"],
  clock: [
    "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8z",
    "M12.5 7H11v6l5.25 3.15.75-1.23-4.5-2.67z",
  ],
  robot: [
    "M20 9V7c0-1.1-.9-2-2-2h-3c0-1.66-1.34-3-3-3S9 3.34 9 5H6c-1.1 0-2 .9-2 2v2c-1.66 0-3 1.34-3 3s1.34 3 3 3v4c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-4c1.66 0 3-1.34 3-3s-1.34-3-3-3zM7.5 11.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5S9.83 13 9 13s-1.5-.67-1.5-1.5zM16 17H8v-2h8v2zm-1-4c-.83 0-1.5-.67-1.5-1.5S14.17 10 15 10s1.5.67 1.5 1.5S15.83 13 15 13z",
  ],
  pin: [
    "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
  ],
};

const loader = new SVGLoader();

function useExtrudedIcon(paths: string[], color: string, targetSize: number) {
  return useMemo(() => {
    const xml = paths.map((d) => `<path fill-rule="evenodd" d="${d}" fill="#fff"/>`).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${xml}</svg>`;
    const data = loader.parse(svg);
    const group = new THREE.Group();
    const solids: THREE.Mesh[] = [];
    const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });

    data.paths.forEach((path) => {
      SVGLoader.createShapes(path).forEach((shape) => {
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: 2.4,
          bevelEnabled: true,
          bevelThickness: 0.2,
          bevelSize: 0.14,
          bevelSegments: 2,
          curveSegments: 10,
        });
        geo.scale(1, -1, 1);
        const mesh = new THREE.Mesh(geo, mat);
        group.add(mesh);
        solids.push(mesh);
      });
    });

    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    const center = box.getCenter(new THREE.Vector3());
    solids.forEach((m) => m.geometry.translate(-center.x, -center.y, -center.z));
    const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
    const s = targetSize / Math.max(size.x, size.y, 0.001);
    group.scale.setScalar(s);
    return group;
  }, [paths, color, targetSize]);
}

function HoloTile({
  iconKey,
  color,
  position,
  phase,
}: {
  iconKey: keyof typeof ICON_PATHS;
  color: string;
  position: [number, number, number];
  phase: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const washRef = useRef<THREE.MeshBasicMaterial>(null);
  const footprint = 0.82;
  const glassH = 0.58;
  const icon = useExtrudedIcon(ICON_PATHS[iconKey], color, footprint * 0.48);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    ref.current.position.y = position[1] + Math.sin(t * 1.2 + phase) * 0.02;
    if (washRef.current) {
      washRef.current.opacity = 0.12 + Math.sin(t * 1.6 + phase) * 0.06;
    }
  });

  return (
    <group ref={ref} position={position}>
      <RoundedBox args={[footprint, glassH, footprint]} radius={0.08} position={[0, glassH * 0.5, 0]}>
        <meshPhysicalMaterial
          color="#d8eefc"
          metalness={0}
          roughness={0.18}
          transmission={0.92}
          thickness={0.1}
          transparent
          opacity={0.5}
        />
      </RoundedBox>
      {/* LED wash glow behind icon */}
      <mesh position={[0, glassH * 0.5, -0.02]}>
        <planeGeometry args={[footprint * 0.72, footprint * 0.72]} />
        <meshBasicMaterial
          ref={washRef}
          color={color}
          transparent
          opacity={0.14}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <primitive object={icon} position={[0, glassH * 0.5, 0]} rotation={[0, Math.PI * 0.5, 0]} />
    </group>
  );
}

/** Flat control tray with LED hologram icons in clear glass cells. */
export function ControlPad() {
  const defs = [
    { key: "home" as const, color: HOLO.cyan },
    { key: "clock" as const, color: HOLO.blue },
    { key: "robot" as const, color: HOLO.magenta },
    { key: "pin" as const, color: HOLO.purple },
  ];
  const gap = 0.98;
  const startZ = ((defs.length - 1) * gap) * 0.5;

  return (
    <group position={[-6.35, 0.08, 0]}>
      <RoundedBox args={[1.15, 0.06, 4.15]} radius={0.1} position={[0, 0.03, 0]}>
        <meshPhysicalMaterial
          color="#d8eefc"
          transparent
          opacity={0.45}
          transmission={0.88}
          roughness={0.2}
        />
      </RoundedBox>
      {defs.map((d, i) => (
        <HoloTile
          key={d.key}
          iconKey={d.key}
          color={d.color}
          position={[0, 0.06, startZ - i * gap]}
          phase={i * 0.85}
        />
      ))}
    </group>
  );
}
