import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

interface LoadingScreen3DProps {
  visible: boolean;
  durationMs?: number;
  theme: 'light' | 'dark';
  onFinish: () => void;
}

function SpinningLogoModel() {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;
    group.rotation.y += delta * 1.1;
    group.position.y = Math.sin(state.clock.elapsedTime * 2.2) * 0.1;
  });

  return (
    <group ref={groupRef} rotation={[0.18, -0.35, 0.12]}>
      {/* Top left Forest Green bar */}
      <RoundedBox args={[1.3, 0.38, 0.38]} radius={0.12} smoothness={4} position={[-0.28, 0.56, 0]}>
        <meshStandardMaterial color="#2f5d50" roughness={0.62} metalness={0.08} />
      </RoundedBox>
      {/* Top right Terracotta square */}
      <RoundedBox args={[0.42, 0.38, 0.38]} radius={0.11} smoothness={4} position={[0.72, 0.56, 0]}>
        <meshStandardMaterial color="#e07a5f" roughness={0.58} metalness={0.08} />
      </RoundedBox>
      {/* Middle Forest Green bar */}
      <RoundedBox args={[1.86, 0.38, 0.38]} radius={0.12} smoothness={4} position={[0, 0, 0]}>
        <meshStandardMaterial color="#2f5d50" roughness={0.62} metalness={0.08} />
      </RoundedBox>
      {/* Bottom Forest Green bar */}
      <RoundedBox args={[1.86, 0.38, 0.38]} radius={0.12} smoothness={4} position={[0, -0.56, 0]}>
        <meshStandardMaterial color="#2f5d50" roughness={0.62} metalness={0.08} />
      </RoundedBox>
    </group>
  );
}

const SYNC_MESSAGES = [
  'Initializing local workspace...',
  'Verifying SQLite schema...',
  'Syncing wallets & goals...',
  'Loading desk diorama...',
  'Ready to go!',
];

export function LoadingScreen3D({
  visible,
  durationMs = 5500,
  theme,
  onFinish,
}: LoadingScreen3DProps) {
  const [progress, setProgress] = useState(0);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setProgress(0);
    const startTime = performance.now();
    const tick = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      setProgress(pct);
      if (elapsed >= durationMs) {
        window.clearInterval(tick);
        onFinish();
      }
    }, 60);
    return () => window.clearInterval(tick);
  }, [visible, durationMs, onFinish]);

  if (!visible) return null;

  const isDark = theme === 'dark';
  const msgIdx = Math.min(
    SYNC_MESSAGES.length - 1,
    Math.floor((progress / 100) * SYNC_MESSAGES.length),
  );

  return (
    <div
      className="fixed inset-0 z-[100] mx-auto flex max-w-md flex-col items-center justify-center px-8 transition-opacity duration-300"
      style={{
        background: isDark
          ? 'linear-gradient(180deg, #101614 0%, #18211e 100%)'
          : 'linear-gradient(180deg, #ede6da 0%, #f8f5ef 100%)',
      }}
      role="status"
      aria-live="polite"
    >
      <div className="h-52 w-full">
        {contextLost ? (
          <div className="flex h-full items-center justify-center">
            <svg viewBox="0 0 64 64" className="h-20 w-20 animate-pulse" aria-hidden="true">
              <g transform="rotate(-7 32 32)">
                <rect x="6" y="10" width="36" height="12" rx="5" fill="#2f5d50" />
                <rect x="46" y="10" width="12" height="12" rx="4" fill="#e07a5f" />
                <rect x="6" y="26" width="52" height="12" rx="5" fill="#2f5d50" />
                <rect x="6" y="42" width="52" height="12" rx="5" fill="#2f5d50" />
              </g>
            </svg>
          </div>
        ) : (
          <Canvas
            frameloop="always"
            dpr={[1, 1.5]}
            camera={{ position: [0, 0.25, 4.2], fov: 38 }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener(
                'webglcontextlost',
                (event) => {
                  event.preventDefault();
                  setContextLost(true);
                },
                { once: true },
              );
            }}
          >
            <hemisphereLight args={[isDark ? '#cbd5e1' : '#fffaf0', '#2f5d50', isDark ? 0.7 : 1.0]} />
            <directionalLight position={[3, 4, 4]} intensity={1.3} color="#fff7ed" />
            <directionalLight position={[-3, -2, 2]} intensity={0.45} color="#fde68a" />
            <SpinningLogoModel />
          </Canvas>
        )}
      </div>

      <h2 className="mt-2 text-lg font-bold tracking-[0.18em] text-[var(--text-primary)]">
        LIFEOS
      </h2>
      <p className="mt-1.5 text-xs font-medium text-[var(--text-secondary)]">
        {SYNC_MESSAGES[msgIdx]}
      </p>

      <div className="mt-5 h-1.5 w-52 overflow-hidden rounded-full bg-[var(--border-subtle)]">
        <div
          className="h-full rounded-full bg-[var(--brand-primary)] transition-all duration-100 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="mt-2 text-[11px] font-semibold text-[var(--brand-text)] tabular-nums">
        {progress}%
      </p>
    </div>
  );
}
