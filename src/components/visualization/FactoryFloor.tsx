"use client";

import { useFrame } from "@react-three/fiber";
import { RoundedBox, Text } from "@react-three/drei";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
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
  const cols = 3;
  const row = Math.floor(index / cols);
  const col = index % cols;
  const x = -STORE.w * 0.32 + col * (STORE.w * 0.32);
  const z = -STORE.d * 0.28 + row * (STORE.d * 0.32);
  return [x, z];
}

function makeIdBadgeTexture(label: string) {
  const c = document.createElement("canvas");
  c.width = 280;
  c.height = 110;
  const ctx = c.getContext("2d")!;
  const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  ctx.fillStyle = "rgba(8, 24, 40, 0.55)";
  roundRect(8, 16, 264, 78, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 212, 255, 0.85)";
  ctx.lineWidth = 3;
  roundRect(8, 16, 264, 78, 14);
  ctx.stroke();
  ctx.shadowColor = "#00d4ff";
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#e8fbff";
  ctx.font = "700 44px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 140, 55);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function GlowEdgeBox({
  args,
  position,
}: {
  args: [number, number, number];
  position?: [number, number, number];
}) {
  const [w, h, d] = args;
  return (
    <group position={position}>
      <RoundedBox args={[w, h, d]} radius={0.1}>
        <meshPhysicalMaterial
          color="#0a1528"
          metalness={0.05}
          roughness={0.12}
          transmission={0.82}
          thickness={0.45}
          transparent
          opacity={0.45}
        />
      </RoundedBox>
      <RoundedBox args={[w * 1.01, h * 1.01, d * 1.01]} radius={0.1}>
        <meshBasicMaterial
          color={HOLO.edgeA}
          transparent
          opacity={0.18}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </RoundedBox>
    </group>
  );
}

function TerraceHill({
  x,
  z,
  density,
  matRefs,
}: {
  x: number;
  z: number;
  density: number;
  matRefs: MutableRefObject<THREE.MeshBasicMaterial[]>;
}) {
  const layers = 12;
  const maxR = 0.55 + density * 0.9;
  const minR = maxR * 0.18;
  const stepY = 0.014;
  const sheet = 0.004;

  return (
    <group position={[x, 0, z]}>
      {Array.from({ length: layers }).map((_, L) => {
        const t = L / (layers - 1);
        const radiusX = maxR - t * (maxR - minR);
        const radiusZ = radiusX * 0.78;
        const col = heatColor(t);
        const baseOpacity = 0.26 + t * 0.42;
        return (
          <group key={L}>
            <mesh
              position={[0, L * stepY + sheet * 0.5, 0]}
              scale={[radiusX, 1, radiusZ]}
            >
              <cylinderGeometry args={[1, 1, sheet, 48]} />
              <meshBasicMaterial
                ref={(m) => {
                  if (m) {
                    m.userData.baseOpacity = baseOpacity;
                    if (!matRefs.current.includes(m)) matRefs.current.push(m);
                  }
                }}
                color={col}
                transparent
                opacity={baseOpacity}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh
              position={[0, L * stepY + sheet, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[radiusX, radiusZ, 1]}
            >
              <torusGeometry args={[1, 0.012, 5, 48]} />
              <meshBasicMaterial
                ref={(m) => {
                  if (m) {
                    m.userData.baseOpacity = baseOpacity * 0.65;
                    if (!matRefs.current.includes(m)) matRefs.current.push(m);
                  }
                }}
                color={col}
                transparent
                opacity={baseOpacity * 0.65}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
              />
            </mesh>
            {L < layers - 1 && (
              <mesh
                position={[0, L * stepY + stepY * 0.45, 0]}
                scale={[radiusX * 0.97, 1, radiusZ * 0.97]}
              >
                <cylinderGeometry args={[1, 1, sheet, 48]} />
                <meshBasicMaterial
                  ref={(m) => {
                    if (m) {
                      m.userData.baseOpacity = baseOpacity * 0.22;
                      if (!matRefs.current.includes(m)) matRefs.current.push(m);
                    }
                  }}
                  color={col}
                  transparent
                  opacity={baseOpacity * 0.22}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                  toneMapped={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

const RIBBON_DEFS: {
  pts: [number, number, number][];
  r: number;
  c: string;
}[] = [
  {
    pts: [
      [-3.5, 0.04, 1.5],
      [-2.4, 0.07, 0.2],
      [-1.2, 0.11, -0.6],
      [0.3, 0.14, -1.0],
      [1.6, 0.1, -0.2],
      [2.8, 0.07, 0.8],
      [3.5, 0.05, 1.6],
    ],
    r: 0.055,
    c: HOLO.cyan,
  },
  {
    pts: [
      [-3.2, 0.04, -1.8],
      [-1.8, 0.09, -1.5],
      [0.0, 0.14, -1.2],
      [1.4, 0.12, -0.5],
      [2.6, 0.08, -1.4],
      [3.4, 0.05, -0.6],
    ],
    r: 0.04,
    c: HOLO.magenta,
  },
  {
    pts: [
      [-2.8, 0.05, 0.8],
      [-1.5, 0.08, 1.2],
      [-0.2, 0.1, 0.4],
      [1.0, 0.12, 0.9],
      [2.2, 0.08, 1.4],
    ],
    r: 0.035,
    c: HOLO.blue,
  },
  {
    pts: [
      [-0.8, 0.05, -2.0],
      [0.5, 0.12, -1.4],
      [1.8, 0.1, 0.2],
      [0.6, 0.07, 1.6],
      [-1.4, 0.05, 1.8],
    ],
    r: 0.03,
    c: HOLO.purple,
  },
];

function FloorFlow() {
  const orbRefs = useRef<THREE.Group[]>([]);
  const orbMeta = useRef(
    Array.from({ length: 14 }, (_, i) => ({
      ribbon: i % RIBBON_DEFS.length,
      speed: 0.08 + (i % 5) * 0.024,
      offset: (i * 0.07) % 1,
    })),
  );

  const { geos, curves } = useMemo(() => {
    const curves = RIBBON_DEFS.map(
      (d) =>
        new THREE.CatmullRomCurve3(d.pts.map((p) => new THREE.Vector3(...p))),
    );
    const geos = RIBBON_DEFS.map((d, i) => {
      return new THREE.TubeGeometry(curves[i], 120, d.r, 10, false);
    });
    return { geos, curves };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    orbMeta.current.forEach((o, i) => {
      const mesh = orbRefs.current[i];
      if (!mesh) return;
      const curve = curves[o.ribbon];
      const u = (o.offset + t * o.speed) % 1;
      const p = curve.getPointAt(u);
      mesh.position.set(p.x, p.y + 0.05, p.z);
    });
  });

  return (
    <group>
      {RIBBON_DEFS.map((d, i) => (
        <mesh key={i} geometry={geos[i]}>
          <meshStandardMaterial
            color={d.c}
            emissive={d.c}
            emissiveIntensity={3.2}
            transparent
            opacity={0.72}
            roughness={0.25}
            metalness={0.05}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
      ))}
      {orbMeta.current.map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            if (el) orbRefs.current[i] = el;
          }}
        >
          <mesh>
            <sphereGeometry args={[0.07, 16, 16]} />
            <meshStandardMaterial
              color={HOLO.orb}
              emissive={HOLO.orb}
              emissiveIntensity={5.5}
              transparent
              opacity={0.95}
              toneMapped={false}
            />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshBasicMaterial
              color={HOLO.orb}
              transparent
              opacity={0.25}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Person({
  position,
  phase,
  label,
}: {
  position: [number, number, number];
  phase: number;
  label: string;
}) {
  const ref = useRef<THREE.Group>(null);
  const badgeTex = useMemo(() => makeIdBadgeTexture(label), [label]);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    const amp = 0.25 + (Math.floor(phase) % 3) * 0.08;
    ref.current.position.x = position[0] + Math.sin(t * 0.5 + phase) * amp;
    ref.current.position.z = position[2] + Math.cos(t * 0.4 + phase) * amp * 0.7;
    ref.current.rotation.y = Math.sin(t * 0.5 + phase) * 0.4;
  });

  return (
    <group ref={ref} position={position}>
      <mesh position={[0, 0.45, 0]}>
        <capsuleGeometry args={[0.12, 0.42, 6, 10]} />
        <meshStandardMaterial color={HOLO.person} roughness={0.9} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <sphereGeometry args={[0.11, 12, 12]} />
        <meshStandardMaterial color={HOLO.person} roughness={0.9} metalness={0.05} />
      </mesh>
      <mesh position={[0.08, 0.88, 0.05]}>
        <sphereGeometry args={[0.035, 8, 8]} />
        <meshStandardMaterial
          color={HOLO.cyan}
          emissive={HOLO.cyan}
          emissiveIntensity={4.5}
          toneMapped={false}
        />
      </mesh>
      <sprite position={[0, 1.15, 0]} scale={[0.7, 0.28, 1]}>
        <spriteMaterial
          map={badgeTex}
          transparent
          depthTest={false}
          toneMapped={false}
        />
      </sprite>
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
  const heatRootRef = useRef<THREE.Group>(null);
  const terraceMats = useRef<THREE.MeshBasicMaterial[]>([]);
  const washMat = useRef<THREE.MeshBasicMaterial>(null);

  const presentWorkers = useMemo(
    () =>
      workers
        .filter((wk) => wk.status === "present" || wk.status === "break")
        .slice(0, 14),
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
      const shortId =
        wk.id.replace(/^worker[-_]?/i, "").slice(0, 6).toUpperCase() ||
        `ID-${i + 1}`;
      return {
        id: wk.id,
        label: shortId.startsWith("ID") ? shortId : `ID-${shortId}`,
        pos: [zx + ox, 0.04, zz + oz] as [number, number, number],
        phase: i * 0.9,
      };
    });
  }, [presentWorkers, topZones]);

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    if (heatRootRef.current) {
      heatRootRef.current.position.y = 0.04 + Math.sin(time * 0.8) * 0.008;
    }
    terraceMats.current.forEach((mat, i) => {
      const base = (mat.userData.baseOpacity as number) ?? 0.35;
      mat.opacity = base + Math.sin(time * 1.1 + i * 0.12) * 0.05;
    });
    if (washMat.current) {
      const base = (washMat.current.userData.baseOpacity as number) ?? 0.06;
      washMat.current.opacity = base + Math.sin(time * 1.1) * 0.02;
    }
  });

  useEffect(() => {
    terraceMats.current = [];
  }, [topZones]);

  return (
    <group position={[0, 0.02, 0]}>
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[w, 0.08, d]} />
        <meshStandardMaterial color={HOLO.floor} roughness={0.85} metalness={0.05} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]}>
        <planeGeometry args={[w * 0.98, d * 0.98]} />
        <meshStandardMaterial
          color="#151a22"
          transparent
          opacity={0.55}
          metalness={0.55}
          roughness={0.35}
        />
      </mesh>

      {/* Low perimeter walls */}
      <mesh position={[0, wallH / 2, -d / 2]}>
        <boxGeometry args={[w, wallH, t]} />
        <meshStandardMaterial color={HOLO.wall} roughness={0.75} metalness={0.02} />
      </mesh>
      <mesh position={[-w * 0.22, wallH / 2, d / 2]}>
        <boxGeometry args={[w * 0.55, wallH, t]} />
        <meshStandardMaterial color={HOLO.wall} roughness={0.75} metalness={0.02} />
      </mesh>
      <mesh position={[-w / 2, wallH / 2, 0]}>
        <boxGeometry args={[t, wallH, d]} />
        <meshStandardMaterial color={HOLO.wall} roughness={0.75} metalness={0.02} />
      </mesh>
      <mesh position={[w / 2, wallH / 2, -d * 0.1]}>
        <boxGeometry args={[t, wallH, d * 0.7]} />
        <meshStandardMaterial color={HOLO.wall} roughness={0.75} metalness={0.02} />
      </mesh>
      <mesh position={[-1.2, wallH * 0.45, -0.6]}>
        <boxGeometry args={[t * 0.9, wallH * 0.9, d * 0.45]} />
        <meshStandardMaterial color={HOLO.wall} roughness={0.75} metalness={0.02} />
      </mesh>
      <mesh position={[2.2, wallH * 0.42, 0.3]}>
        <boxGeometry args={[w * 0.28, wallH * 0.85, t * 0.9]} />
        <meshStandardMaterial color={HOLO.wall} roughness={0.75} metalness={0.02} />
      </mesh>

      <Shelf x={-2.6} z={-1.3} len={2.4} label="A1" />
      <Shelf x={-2.6} z={0.5} len={2.2} />
      <Shelf x={0.4} z={-1.4} len={2.6} label="QC" />
      <Shelf x={2.8} z={-0.8} len={1.8} rotY={Math.PI / 2} />
      <Shelf x={1.6} z={1.3} len={2.0} label="PKG" />

      <group ref={heatRootRef} position={[0, 0.04, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <planeGeometry args={[w * 0.92, d * 0.92]} />
          <meshBasicMaterial
            ref={(m) => {
              washMat.current = m;
              if (m) m.userData.baseOpacity = 0.06;
            }}
            color={HOLO.cyan}
            transparent
            opacity={0.06}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        {topZones.slice(0, 6).map((zone, i) => {
          const [x, z] = zoneToLocal(zone, i);
          return (
            <TerraceHill
              key={zone.zoneId}
              x={x}
              z={z}
              density={Math.min(1, Math.max(0.15, zone.density))}
              matRefs={terraceMats}
            />
          );
        })}

        <FloorFlow />
      </group>

      {peoplePositions.map((p) => (
        <Person key={p.id} position={p.pos} phase={p.phase} label={p.label} />
      ))}

      <GlowEdgeBox args={[11.2, 0.12, 7.2]} position={[0, -0.06, 0]} />
    </group>
  );
}
