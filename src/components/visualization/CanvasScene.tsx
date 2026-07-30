"use client";

import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { SceneContent } from "./SceneContent";

export function CanvasScene() {
  return (
    <Canvas
      className="h-full w-full"
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 36, position: [9.5, 8.2, 10.5], near: 0.1, far: 120 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.95;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
    >
      <SceneContent />
    </Canvas>
  );
}
