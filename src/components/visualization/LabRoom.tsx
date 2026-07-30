"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { HOLO, ROOM } from "./constants";

function makeBrushedTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1a222c";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 120; i++) {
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

function makeGridTexture() {
  const size = 512;
  const cells = 24;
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

/** Dark lab enclosure with sunken brushed-metal floor. */
export function LabRoom() {
  const { w, h, d, floorY } = ROOM;
  const brushed = useMemo(() => makeBrushedTexture(), []);
  const grid = useMemo(() => makeGridTexture(), []);
  const wallH = h - floorY;
  const wallCy = floorY + wallH * 0.5;
  const wallT = 0.45;

  return (
    <group name="LabRoom">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY + 0.03, 0]}>
        <planeGeometry args={[w - 0.4, d - 0.4]} />
        <meshStandardMaterial
          color={HOLO.metalFloor}
          map={brushed}
          metalness={0.9}
          roughness={0.45}
          envMapIntensity={0.8}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY + 0.04, 0]}>
        <planeGeometry args={[w - 0.6, d - 0.6]} />
        <meshBasicMaterial map={grid} transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <mesh position={[0, floorY - 0.16, 0]}>
        <boxGeometry args={[w, 0.35, d]} />
        <meshStandardMaterial color={HOLO.metalFloor} metalness={0.9} roughness={0.5} />
      </mesh>

      {/* Walls */}
      <mesh position={[0, wallCy, d * 0.5 - wallT * 0.5]}>
        <boxGeometry args={[w, wallH, wallT]} />
        <meshStandardMaterial color={HOLO.metalWall} metalness={0.85} roughness={0.55} />
      </mesh>
      <mesh position={[0, wallCy, -d * 0.5 + wallT * 0.5]}>
        <boxGeometry args={[w, wallH, wallT]} />
        <meshStandardMaterial color={HOLO.metalWall} metalness={0.85} roughness={0.55} />
      </mesh>
      <mesh position={[w * 0.5 - wallT * 0.5, wallCy, 0]}>
        <boxGeometry args={[wallT, wallH, d]} />
        <meshStandardMaterial color={HOLO.metalWall} metalness={0.85} roughness={0.55} />
      </mesh>
      <mesh position={[-w * 0.5 + wallT * 0.5, wallCy, 0]}>
        <boxGeometry args={[wallT, wallH, d]} />
        <meshStandardMaterial color={HOLO.metalWall} metalness={0.85} roughness={0.55} />
      </mesh>

      <mesh position={[0, h - 0.15, 0]}>
        <boxGeometry args={[w - 0.2, 0.35, d - 0.2]} />
        <meshStandardMaterial color={HOLO.metalCeil} metalness={0.8} roughness={0.6} />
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
              emissiveIntensity={1.4}
              toneMapped={false}
            />
          </mesh>
          <pointLight color="#a8c8e8" intensity={2} distance={16} decay={2} position={[0, -0.8, 0]} />
        </group>
      ))}
    </group>
  );
}
