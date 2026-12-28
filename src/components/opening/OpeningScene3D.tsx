"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Float, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

type Act = 0 | 1 | 2;

const ACT_COLOR: Record<Act, string> = {
  0: "#f87171",
  1: "#fbbf24",
  2: "#6ee7c8",
};

function Led({
  position,
  color,
  active,
  pulse,
  reduced,
}: {
  position: [number, number, number];
  color: string;
  active: boolean;
  pulse: boolean;
  reduced: boolean;
}) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const mat = ref.current.material as THREE.MeshStandardMaterial;
    if (!active) {
      mat.emissiveIntensity = 0.15;
      return;
    }
    if (pulse && !reduced) {
      const t = state.clock.elapsedTime;
      mat.emissiveIntensity = 1.6 + Math.sin(t * 4.2) * 1.1;
    } else {
      mat.emissiveIntensity = 2;
    }
  });
  return (
    <mesh ref={ref} position={position}>
      <sphereGeometry args={[0.055, 16, 16]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 2 : 0.15} toneMapped={false} />
    </mesh>
  );
}

function SignalRing({ act, reduced }: { act: Act; reduced: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const mat = ref.current.material as THREE.MeshBasicMaterial;
    if (reduced) {
      ref.current.scale.setScalar(act === 0 ? 1.2 : 1);
      mat.opacity = act === 0 ? 0.35 : 0.18;
      return;
    }
    const t = state.clock.elapsedTime;
    if (act === 0) {
      const p = (t * 0.9) % 1;
      const s = 0.9 + p * 1.3;
      ref.current.scale.set(s, s, s);
      mat.opacity = (1 - p) * 0.55;
    } else if (act === 1) {
      const s = 1 + Math.sin(t * 2.2) * 0.08;
      ref.current.scale.set(s, s, s);
      mat.opacity = 0.35 + Math.sin(t * 2.2) * 0.1;
    } else {
      const s = 1 + Math.sin(t * 1.2) * 0.03;
      ref.current.scale.set(s, s, s);
      mat.opacity = 0.28;
    }
  });
  const color = ACT_COLOR[act];
  return (
    <mesh ref={ref} position={[0.85, 0.72, 0.32]} rotation={[Math.PI / 2.4, 0, 0]}>
      <torusGeometry args={[0.28, 0.018, 16, 64]} />
      <meshBasicMaterial color={color} transparent opacity={0.35} toneMapped={false} />
    </mesh>
  );
}

function StatusOrb({ act, reduced }: { act: Act; reduced: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    if (reduced) {
      ref.current.position.y = 1.55;
      ref.current.rotation.y = 0.4;
      return;
    }
    const t = state.clock.elapsedTime;
    ref.current.position.y = 1.55 + Math.sin(t * (act === 1 ? 2.4 : 1.4)) * 0.06;
    ref.current.rotation.y = t * 0.45;
  });
  const color = ACT_COLOR[act];
  return (
    <group ref={ref} position={[0, 1.55, 0]}>
      <mesh>
        <icosahedronGeometry args={[0.18, 1]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.9}
          roughness={0.2}
          metalness={0.35}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.32, 0.012, 16, 64]} />
        <meshBasicMaterial color={color} transparent opacity={0.55} toneMapped={false} />
      </mesh>
    </group>
  );
}

function RouterModel({ act, reduced }: { act: Act; reduced: boolean }) {
  const group = useRef<THREE.Group>(null);
  const losColor = act === 0 ? "#f87171" : "rgba(255,255,255,0.25)";
  const powerColor = "#6ee7c8";
  const netColor = act === 2 ? "#6ee7c8" : act === 1 ? "#fbbf24" : "rgba(255,255,255,0.25)";

  useFrame((state) => {
    if (!group.current) return;
    if (reduced) {
      group.current.rotation.y = -0.35;
      group.current.position.y = 0;
      return;
    }
    const t = state.clock.elapsedTime;
    group.current.rotation.y = -0.35 + Math.sin(t * 0.45) * 0.08;
    group.current.position.y = Math.sin(t * 0.9) * 0.02;
    if (act === 0) {
      group.current.rotation.z = Math.sin(t * 10) * 0.004;
    } else {
      group.current.rotation.z = 0;
    }
  });

  return (
    <group ref={group} position={[0, -0.15, 0]}>
      {/* Router body */}
      <RoundedBox args={[2.1, 0.52, 1.2]} radius={0.12} smoothness={6} position={[0, 0.26, 0]}>
        <meshStandardMaterial color="#163a42" roughness={0.35} metalness={0.25} />
      </RoundedBox>
      {/* Top accent */}
      <RoundedBox args={[2.0, 0.04, 1.1]} radius={0.02} smoothness={4} position={[0, 0.53, 0]}>
        <meshStandardMaterial color="#1f4f59" roughness={0.3} metalness={0.3} />
      </RoundedBox>
      {/* Front panel */}
      <RoundedBox args={[1.9, 0.18, 0.04]} radius={0.02} smoothness={4} position={[0, 0.22, 0.61]}>
        <meshStandardMaterial color="#0f2c33" roughness={0.5} metalness={0.15} />
      </RoundedBox>

      {/* Antenna left */}
      <group position={[-0.68, 0.52, -0.2]} rotation={[0, 0, 0.28]}>
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.04, 0.055, 1.1, 20]} />
          <meshStandardMaterial color="#d7e7e5" roughness={0.35} metalness={0.4} />
        </mesh>
        <mesh position={[0, 1.12, 0]}>
          <sphereGeometry args={[0.06, 16, 16]} />
          <meshStandardMaterial color="#d7e7e5" roughness={0.35} metalness={0.4} />
        </mesh>
      </group>
      {/* Antenna right */}
      <group position={[0.68, 0.52, -0.2]} rotation={[0, 0, -0.28]}>
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.04, 0.055, 1.1, 20]} />
          <meshStandardMaterial color="#d7e7e5" roughness={0.35} metalness={0.4} />
        </mesh>
        <mesh position={[0, 1.12, 0]}>
          <sphereGeometry args={[0.06, 16, 16]} />
          <meshStandardMaterial color="#d7e7e5" roughness={0.35} metalness={0.4} />
        </mesh>
      </group>

      {/* LEDs */}
      <Led position={[-0.45, 0.22, 0.64]} color={powerColor} active pulse={false} reduced={reduced} />
      <Led position={[-0.2, 0.22, 0.64]} color={netColor} active={act !== 0} pulse={act === 1} reduced={reduced} />
      <Led position={[0.05, 0.22, 0.64]} color={act === 0 ? "#f87171" : "#6ee7c8"} active pulse={act === 0} reduced={reduced} />
      <Led position={[0.45, 0.22, 0.64]} color={losColor} active pulse={act === 0} reduced={reduced} />

      {/* Base shadow pad */}
      <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.7, 48]} />
        <meshBasicMaterial color="#6ee7c8" transparent opacity={0.06} />
      </mesh>
    </group>
  );
}

function Scene({ act, reduced }: { act: Act; reduced: boolean }) {
  const keyLight = useRef<THREE.PointLight>(null);
  useFrame(() => {
    if (!keyLight.current) return;
    const target = ACT_COLOR[act];
    keyLight.current.color.lerp(new THREE.Color(target), 0.05);
  });

  return (
    <>
      <color attach="background" args={["#0b1f24"]} />
      <fog attach="fog" args={["#0b1f24", 6, 12]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 5, 4]} intensity={1.2} color="#e9fbf6" />
      <directionalLight position={[-4, 2, -2]} intensity={0.35} color="#6ee7c8" />
      <pointLight ref={keyLight} position={[0, 2.2, 2.2]} intensity={10} distance={8} color={ACT_COLOR[act]} />

      <Float speed={reduced ? 0 : 1.2} rotationIntensity={reduced ? 0 : 0.15} floatIntensity={reduced ? 0 : 0.35}>
        <RouterModel act={act} reduced={reduced} />
      </Float>
      <SignalRing act={act} reduced={reduced} />
      <StatusOrb act={act} reduced={reduced} />

      <ContactShadows position={[0, -0.22, 0]} opacity={0.45} scale={8} blur={2.2} far={2.5} color="#000000" />
    </>
  );
}

export default function OpeningScene3D({ act, reduced }: { act: Act; reduced: boolean }) {
  return (
    <div className="relative h-[300px] w-full sm:h-[340px]" aria-label="Visual 3D status router SevaAI" role="img">
      <Canvas
        dpr={[1, 1.8]}
        camera={{ position: [0.2, 1.35, 4.2], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <Scene act={act} reduced={reduced} />
      </Canvas>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0f2b31] to-transparent" />
    </div>
  );
}
