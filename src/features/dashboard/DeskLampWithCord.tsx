import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';

interface DeskLampWithCordProps {
  theme: 'light' | 'dark';
  focusProgressRatio: number;
  isSelected: boolean;
  onToggleTheme: () => void;
  onSelectFocus: () => void;
  onDragCordChange: (isDragging: boolean) => void;
}

const MAX_PULL_DISTANCE = 0.24;
const PULL_TRIGGER_PX = 24;

// Subtle offline mechanical switch click via Web Audio API (0 KB assets)
function playPullClickSound(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.045);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.055);
    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    // Ignore audio restrictions on locked contexts.
  }
}

export function DeskLampWithCord({
  theme,
  focusProgressRatio,
  isSelected,
  onToggleTheme,
  onSelectFocus,
  onDragCordChange,
}: DeskLampWithCordProps) {
  const { invalidate } = useThree();
  const isLampOn = theme === 'dark';

  const groupRef = useRef<THREE.Group>(null);
  const cordGroupRef = useRef<THREE.Group>(null);
  const pointLightRef = useRef<THREE.PointLight>(null);
  const bulbMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const coneMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const isDraggingRef = useRef(false);
  const pullTargetRef = useRef(0);
  const pullCurrentRef = useRef(0);
  const hasTriggeredRef = useRef(false);

  const focusBoost = 0.8 + Math.max(0, Math.min(1, focusProgressRatio)) * 0.45;
  const targetLightIntensity = isLampOn ? 3.2 * focusBoost : 0.0;
  const targetEmissive = isLampOn ? 2.2 : 0.04;
  const targetConeOpacity = isLampOn ? 0.16 : 0.0;
  const targetScale = isSelected ? 1.07 : 1.0;

  useEffect(() => {
    invalidate();
  }, [theme, focusProgressRatio, isSelected, invalidate]);

  useFrame((_, delta) => {
    let keepRendering = false;
    const step = Math.min(delta * 10, 1);

    if (cordGroupRef.current) {
      const nextPull = THREE.MathUtils.lerp(
        pullCurrentRef.current,
        pullTargetRef.current,
        Math.min(delta * 16, 1),
      );
      pullCurrentRef.current = nextPull;
      cordGroupRef.current.position.y = -nextPull;
      if (Math.abs(nextPull - pullTargetRef.current) > 0.002) {
        keepRendering = true;
      } else {
        pullCurrentRef.current = pullTargetRef.current;
      }
    }

    if (pointLightRef.current) {
      const nextInt = THREE.MathUtils.lerp(
        pointLightRef.current.intensity,
        targetLightIntensity,
        step,
      );
      pointLightRef.current.intensity = nextInt;
      if (Math.abs(nextInt - targetLightIntensity) > 0.02) keepRendering = true;
    }

    if (bulbMatRef.current) {
      const nextEm = THREE.MathUtils.lerp(
        bulbMatRef.current.emissiveIntensity,
        targetEmissive,
        step,
      );
      bulbMatRef.current.emissiveIntensity = nextEm;
      if (Math.abs(nextEm - targetEmissive) > 0.02) keepRendering = true;
    }

    if (coneMatRef.current) {
      const nextOp = THREE.MathUtils.lerp(
        coneMatRef.current.opacity,
        targetConeOpacity,
        step,
      );
      coneMatRef.current.opacity = nextOp;
      if (Math.abs(nextOp - targetConeOpacity) > 0.003) keepRendering = true;
    }

    if (groupRef.current) {
      const nextScale = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, step);
      groupRef.current.scale.setScalar(nextScale);
      if (Math.abs(nextScale - targetScale) > 0.002) keepRendering = true;
    }

    if (keepRendering) invalidate();
  });

  const triggerSwitch = (): void => {
    playPullClickSound();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(12);
    }
    onToggleTheme();
  };

  const handleCordPointerDown = (e: ThreeEvent<PointerEvent>): void => {
    e.stopPropagation();
    isDraggingRef.current = true;
    hasTriggeredRef.current = false;
    onDragCordChange(true);

    const startY = e.clientY;
    let maxDeltaY = 0;

    const handleMove = (ev: PointerEvent): void => {
      if (!isDraggingRef.current) return;
      const dy = Math.max(0, ev.clientY - startY);
      maxDeltaY = Math.max(maxDeltaY, dy);

      const normalized = Math.min(dy / 50, 1);
      pullTargetRef.current = normalized * MAX_PULL_DISTANCE;
      invalidate();

      if (dy >= PULL_TRIGGER_PX && !hasTriggeredRef.current) {
        hasTriggeredRef.current = true;
        triggerSwitch();
      }
    };

    const handleUp = (): void => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);

      if (!hasTriggeredRef.current && maxDeltaY < 10) {
        pullTargetRef.current = MAX_PULL_DISTANCE * 0.72;
        triggerSwitch();
        window.setTimeout(() => {
          pullTargetRef.current = 0;
          invalidate();
        }, 120);
      } else {
        pullTargetRef.current = 0;
      }

      isDraggingRef.current = false;
      onDragCordChange(false);
      invalidate();
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const handleLampBodyClick = (e: ThreeEvent<MouseEvent>): void => {
    e.stopPropagation();
    if (e.delta > 6) return;
    onSelectFocus();
  };

  return (
    <group ref={groupRef} position={[1.22, 0.02, 0.34]}>
      {/* Base blob shadow */}
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.38, 24]} />
        <meshBasicMaterial color="#1f2937" transparent opacity={0.14} depthWrite={false} />
      </mesh>

      {/* Lamp Body (Exact kinematic hierarchy: Base -> Lower Arm -> Elbow -> Upper Arm -> Head Socket -> Hollow Shade) */}
      <group onClick={handleLampBodyClick}>
        {/* Stepped Weighted Base */}
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.25, 0.3, 0.08, 28]} />
          <meshStandardMaterial color="#334155" roughness={0.76} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.09, 0]}>
          <cylinderGeometry args={[0.14, 0.18, 0.04, 24]} />
          <meshStandardMaterial color="#1e293b" roughness={0.72} metalness={0.12} />
        </mesh>

        {/* Lower Pivot Joint at [0, 0.12, 0] */}
        <group position={[0, 0.12, 0]} rotation={[0, 0, -0.34]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.042, 0.042, 0.08, 16]} />
            <meshStandardMaterial color="#d4a373" roughness={0.5} metalness={0.25} />
          </mesh>
          {/* Lower Arm Strut */}
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.028, 0.032, 0.56, 16]} />
            <meshStandardMaterial color="#334155" roughness={0.72} metalness={0.1} />
          </mesh>

          {/* Elbow Joint at EXACT tip of Lower Arm [0, 0.56, 0] */}
          <group position={[0, 0.56, 0]} rotation={[0, 0, 1.05]}>
            <mesh>
              <sphereGeometry args={[0.048, 16, 16]} />
              <meshStandardMaterial color="#d4a373" roughness={0.5} metalness={0.25} />
            </mesh>
            {/* Upper Arm Strut */}
            <mesh position={[0, 0.24, 0]}>
              <cylinderGeometry args={[0.024, 0.028, 0.48, 16]} />
              <meshStandardMaterial color="#334155" roughness={0.72} metalness={0.1} />
            </mesh>

            {/* Lamp Head attached cleanly at EXACT tip of Upper Arm [0, 0.48, 0] — aimed left onto the Logbook */}
            <group position={[0, 0.48, 0]} rotation={[0, 0, -1.32]}>
              {/* Neck hinge */}
              <mesh>
                <sphereGeometry args={[0.038, 14, 14]} />
                <meshStandardMaterial color="#d4a373" roughness={0.5} metalness={0.25} />
              </mesh>
              {/* Top Socket Cap (sits cleanly above the shade apex) */}
              <mesh position={[0, -0.055, 0]}>
                <cylinderGeometry args={[0.068, 0.086, 0.1, 22]} />
                <meshStandardMaterial color="#c8644a" roughness={0.72} metalness={0.06} />
              </mesh>
              {/* Hollow Outer Shade (open-ended truncated cone — zero arm poke-through!) */}
              <mesh position={[0, -0.22, 0]}>
                <cylinderGeometry args={[0.086, 0.255, 0.25, 28, 1, true]} />
                <meshStandardMaterial
                  color="#e07a5f"
                  roughness={0.74}
                  metalness={0.05}
                  side={THREE.DoubleSide}
                />
              </mesh>
              {/* Inner Warm Cream Lining */}
              <mesh position={[0, -0.222, 0]}>
                <cylinderGeometry args={[0.08, 0.245, 0.24, 28, 1, true]} />
                <meshStandardMaterial
                  color={isLampOn ? '#fef3c7' : '#f5ede0'}
                  emissive={isLampOn ? '#fde68a' : '#000000'}
                  emissiveIntensity={isLampOn ? 0.45 : 0}
                  roughness={0.5}
                  side={THREE.BackSide}
                />
              </mesh>
              {/* Crisp Bottom Rim Ring */}
              <mesh position={[0, -0.345, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.252, 0.012, 10, 32]} />
                <meshStandardMaterial color="#c8644a" roughness={0.7} metalness={0.06} />
              </mesh>
              {/* Bulb nestled STRICTLY inside the hollow shade cavity */}
              <mesh position={[0, -0.24, 0]}>
                <sphereGeometry args={[0.068, 16, 16]} />
                <meshStandardMaterial
                  ref={bulbMatRef}
                  color={isLampOn ? '#fef08a' : '#e2e8f0'}
                  emissive="#fbbf24"
                  emissiveIntensity={targetEmissive}
                  roughness={0.25}
                />
              </mesh>

              {/* Soft Warm Light & Cone Beam strictly aligned under the shade toward the Logbook */}
              <pointLight
                ref={pointLightRef}
                position={[0, -0.34, 0]}
                color="#fcd34d"
                intensity={targetLightIntensity}
                distance={5.0}
                decay={1.6}
              />
              <mesh position={[0, -0.82, 0]} raycast={() => null}>
                <coneGeometry args={[0.72, 1.0, 28, 1, true]} />
                <meshBasicMaterial
                  ref={coneMatRef}
                  color="#fde68a"
                  transparent
                  opacity={targetConeOpacity}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>

              {/* Anchored Pull-Cord Switch hanging straight down from front-outer shade rim */}
              <group position={[0.14, -0.34, 0.12]} rotation={[0, 0, -(-0.34 + 1.05 - 1.32)]}>
                {/* Small brass eyelet grommet */}
                <mesh position={[0, 0.005, 0]}>
                  <cylinderGeometry args={[0.016, 0.016, 0.02, 12]} />
                  <meshStandardMaterial color="#d4a373" roughness={0.45} metalness={0.3} />
                </mesh>
                <group ref={cordGroupRef}>
                  {/* Short clean cord kept well above the desk & away from the lower arm */}
                  <mesh position={[0, -0.075, 0]}>
                    <cylinderGeometry args={[0.006, 0.006, 0.15, 8]} />
                    <meshStandardMaterial color="#d4a373" roughness={0.45} metalness={0.25} />
                  </mesh>
                  {/* Tactile turned terracotta/gold pull knob */}
                  <mesh position={[0, -0.165, 0]}>
                    <cylinderGeometry args={[0.013, 0.026, 0.052, 14]} />
                    <meshStandardMaterial
                      color={isLampOn ? '#fbbf24' : '#e07a5f'}
                      emissive={isLampOn ? '#f59e0b' : '#000000'}
                      emissiveIntensity={isLampOn ? 0.5 : 0}
                      roughness={0.42}
                    />
                  </mesh>
                  <mesh position={[0, -0.194, 0]}>
                    <sphereGeometry args={[0.026, 14, 12]} />
                    <meshStandardMaterial
                      color={isLampOn ? '#fbbf24' : '#e07a5f'}
                      emissive={isLampOn ? '#f59e0b' : '#000000'}
                      emissiveIntensity={isLampOn ? 0.5 : 0}
                      roughness={0.42}
                    />
                  </mesh>
                  {/* Generous invisible touch hitbox for mobile thumbs */}
                  <mesh
                    position={[0, -0.13, 0]}
                    onPointerDown={handleCordPointerDown}
                    onPointerOver={() => {
                      document.body.style.cursor = 'grab';
                    }}
                    onPointerOut={() => {
                      document.body.style.cursor = 'auto';
                    }}
                  >
                    <cylinderGeometry args={[0.13, 0.13, 0.3, 12]} />
                    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
