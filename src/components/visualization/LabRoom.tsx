"use client";

import { MeshReflectorMaterial } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import { HOLO, ROOM } from "./constants";

function makeBrushedTexture(size = 1024) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1a222c";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 220; i++) {
    const y = Math.random() * size;
    ctx.strokeStyle = `rgba(180,200,220,${0.03 + Math.random() * 0.06})`;
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + (Math.random() - 0.5) * 3);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGridTexture(size = 1024, cells = 28) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  const step = size / cells;
  ctx.strokeStyle = "rgba(26, 58, 92, 0.55)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Dark lab enclosure with sunken brushed-metal floor, mirror, trims. */
export function LabRoom() {
  const { w, h, d, floorY } = ROOM;
  const brushed = useMemo(() => makeBrushedTexture(), []);
  const grid = useMemo(() => makeGridTexture(), []);
  const wallH = h - floorY;
  const wallCy = floorY + wallH * 0.5;
  const wallT = 0.45;
  const trimY = floorY + 0.12;
  const pillarH = h - floorY - 0.4;

  return (
    <group name="LabRoom">
      {/* Mirror floor (muted steel reflection) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY + 0.02, 0]}>
        <planeGeometry args={[w - 0.4, d - 0.4]} />
        <MeshReflectorMaterial
          blur={[300, 100]}
          resolution={512}
          mixBlur={0.85}
          mixStrength={0.55}
          roughness={0.65}
          depthScale={0.6}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color="#6a7a8c"
          metalness={0.7}
          mirror={0.45}
        />
      </mesh>

      {/* Brushed metal overlay — lets mirror peek through */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY + 0.035, 0]}>
        <planeGeometry args={[w - 0.35, d - 0.35]} />
        <meshPhysicalMaterial
          color={HOLO.metalFloor}
          map={brushed}
          metalness={0.9}
          roughness={0.38}
          transparent
          opacity={0.78}
          envMapIntensity={1.1}
          clearcoat={0.15}
          clearcoatRoughness={0.4}
        />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY + 0.045, 0]}>
        <planeGeometry args={[w - 0.6, d - 0.6]} />
        <meshBasicMaterial
          map={grid}
          transparent
          opacity={0.55}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <mesh position={[0, floorY - 0.16, 0]}>
        <boxGeometry args={[w, 0.35, d]} />
        <meshStandardMaterial
          color={HOLO.metalFloor}
          map={brushed}
          metalness={0.92}
          roughness={0.42}
          envMapIntensity={1.15}
        />
      </mesh>

      {/* Walls */}
      <mesh position={[0, wallCy, d * 0.5 - wallT * 0.5]}>
        <boxGeometry args={[w, wallH, wallT]} />
        <meshStandardMaterial
          color={HOLO.metalWall}
          map={brushed}
          metalness={0.88}
          roughness={0.5}
          envMapIntensity={0.75}
        />
      </mesh>
      <mesh position={[0, wallCy, -d * 0.5 + wallT * 0.5]}>
        <boxGeometry args={[w, wallH, wallT]} />
        <meshStandardMaterial
          color={HOLO.metalWall}
          map={brushed}
          metalness={0.88}
          roughness={0.5}
          envMapIntensity={0.75}
        />
      </mesh>
      <mesh position={[w * 0.5 - wallT * 0.5, wallCy, 0]}>
        <boxGeometry args={[wallT, wallH, d]} />
        <meshStandardMaterial
          color={HOLO.metalWall}
          map={brushed}
          metalness={0.88}
          roughness={0.5}
          envMapIntensity={0.75}
        />
      </mesh>
      <mesh position={[-w * 0.5 + wallT * 0.5, wallCy, 0]}>
        <boxGeometry args={[wallT, wallH, d]} />
        <meshStandardMaterial
          color={HOLO.metalWall}
          map={brushed}
          metalness={0.88}
          roughness={0.5}
          envMapIntensity={0.75}
        />
      </mesh>

      <mesh position={[0, h - 0.15, 0]}>
        <boxGeometry args={[w - 0.2, 0.35, d - 0.2]} />
        <meshStandardMaterial
          color={HOLO.metalCeil}
          metalness={0.85}
          roughness={0.55}
          envMapIntensity={0.45}
        />
      </mesh>

      {/* Ceiling light panels */}
      {[
        [-8, 0],
        [0, 0],
        [8, 0],
        [-8, 7],
        [0, 7],
        [8, 7],
        [-8, -7],
        [0, -7],
        [8, -7],
      ].map(([px, pz], i) => (
        <group key={i} position={[px, h - 0.38, pz]}>
          <mesh>
            <boxGeometry args={[4.2, 0.08, 1.1]} />
            <meshStandardMaterial
              color="#b8d4f0"
              emissive="#7eb6e8"
              emissiveIntensity={1.6}
              roughness={0.4}
              metalness={0.1}
              toneMapped={false}
            />
          </mesh>
          <pointLight
            color="#a8c8e8"
            intensity={2.2}
            distance={16}
            decay={2}
            position={[0, -0.82, 0]}
          />
        </group>
      ))}

      {/* Floor perimeter trim */}
      {(
        [
          [w - 0.3, 0.18, 0.22, 0, trimY, d * 0.5 - 0.35],
          [w - 0.3, 0.18, 0.22, 0, trimY, -d * 0.5 + 0.35],
          [0.22, 0.18, d - 0.3, w * 0.5 - 0.35, trimY, 0],
          [0.22, 0.18, d - 0.3, -w * 0.5 + 0.35, trimY, 0],
        ] as const
      ).map(([tw, th, td, x, y, z], i) => (
        <mesh key={`trim-${i}`} position={[x, y, z]}>
          <boxGeometry args={[tw, th, td]} />
          <meshStandardMaterial
            color={HOLO.metalTrim}
            metalness={0.95}
            roughness={0.28}
            envMapIntensity={1.2}
          />
        </mesh>
      ))}

      {/* Cyan accent hairlines on ±Z walls */}
      {([-1, 1] as const).map((side) => (
        <mesh
          key={`accent-${side}`}
          position={[0, 3.2, side * (d * 0.5 - wallT - 0.08)]}
        >
          <boxGeometry args={[w - 2, 0.04, 0.04]} />
          <meshBasicMaterial
            color={HOLO.cyan}
            transparent
            opacity={0.18}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Corner pillars */}
      {(
        [
          [w * 0.5 - 0.55, d * 0.5 - 0.55],
          [w * 0.5 - 0.55, -d * 0.5 + 0.55],
          [-w * 0.5 + 0.55, d * 0.5 - 0.55],
          [-w * 0.5 + 0.55, -d * 0.5 + 0.55],
        ] as const
      ).map(([cx, cz], i) => (
        <mesh key={`pillar-${i}`} position={[cx, floorY + pillarH * 0.5, cz]}>
          <boxGeometry args={[0.55, pillarH, 0.55]} />
          <meshStandardMaterial
            color={HOLO.metalTrim}
            metalness={0.95}
            roughness={0.28}
            envMapIntensity={1.2}
          />
        </mesh>
      ))}
    </group>
  );
}
