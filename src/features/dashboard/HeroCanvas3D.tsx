import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

import { DeskDiorama } from './DeskDiorama';
import { cn } from '@/lib/cn';
import type { DashboardHeroState, DioramaObjectId } from '@/types';

interface HeroCanvas3DProps {
  heroState: DashboardHeroState;
  theme: 'light' | 'dark';
  selectedObject: DioramaObjectId | null;
  onSelectObject: (id: DioramaObjectId | null) => void;
  onToggleTheme: () => void;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(0, 3.15, 5.1);
const DEFAULT_TARGET = new THREE.Vector3(0, -0.1, 0);

// World-space approximate camera poses zoomed closely onto each tilted desk object
const OBJECT_CAMERA_PRESETS: Record<
  DioramaObjectId,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  finance: {
    pos: new THREE.Vector3(-1.35, 1.55, 2.35),
    target: new THREE.Vector3(-1.15, 0.05, 0.85),
  },
  wishlist: {
    pos: new THREE.Vector3(-0.65, 1.65, 1.95),
    target: new THREE.Vector3(-0.55, 0.05, 0.05),
  },
  declutter: {
    pos: new THREE.Vector3(1.55, 1.75, 1.25),
    target: new THREE.Vector3(1.15, 0.05, -1.05),
  },
  focus: {
    pos: new THREE.Vector3(1.45, 1.85, 2.45),
    target: new THREE.Vector3(1.2, 0.25, -0.15),
  },
  logbook: {
    pos: new THREE.Vector3(0.55, 1.85, 2.25),
    target: new THREE.Vector3(0.45, -0.05, 0.15),
  },
};

interface CameraFocusRigProps {
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  focusTarget: DioramaObjectId | null;
  resetSignal: number;
}

function CameraFocusRig({ controlsRef, focusTarget, resetSignal }: CameraFocusRigProps) {
  const { camera, invalidate } = useThree();
  const isAnimatingRef = useRef(false);
  const desiredPosRef = useRef(DEFAULT_CAMERA_POS.clone());
  const desiredTargetRef = useRef(DEFAULT_TARGET.clone());

  useEffect(() => {
    if (focusTarget) {
      const preset = OBJECT_CAMERA_PRESETS[focusTarget];
      desiredPosRef.current.copy(preset.pos);
      desiredTargetRef.current.copy(preset.target);
    } else {
      desiredPosRef.current.copy(DEFAULT_CAMERA_POS);
      desiredTargetRef.current.copy(DEFAULT_TARGET);
    }
    isAnimatingRef.current = true;
    invalidate();
  }, [focusTarget, resetSignal, invalidate]);

  useFrame((_, delta) => {
    if (!isAnimatingRef.current) return;
    const step = Math.min(delta * 5.5, 1);

    camera.position.lerp(desiredPosRef.current, step);
    const controls = controlsRef.current;
    if (controls) {
      controls.target.lerp(desiredTargetRef.current, step);
      controls.update();
    }

    const posDone = camera.position.distanceTo(desiredPosRef.current) < 0.02;
    const tgtDone = !controls || controls.target.distanceTo(desiredTargetRef.current) < 0.02;
    if (posDone && tgtDone) {
      camera.position.copy(desiredPosRef.current);
      if (controls) {
        controls.target.copy(desiredTargetRef.current);
        controls.update();
      }
      isAnimatingRef.current = false;
    } else {
      invalidate();
    }
  });

  return null;
}

export function HeroCanvas3D({
  heroState,
  theme,
  selectedObject,
  onSelectObject,
  onToggleTheme,
}: HeroCanvas3DProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [isDraggingCord, setIsDraggingCord] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  if (contextLost) {
    return (
      <div className="flex h-[38vh] min-h-[260px] w-full flex-col items-center justify-center rounded-b-3xl bg-gradient-to-b from-[var(--bg-diorama-top)] to-[var(--bg-diorama-bottom)] px-6 text-center">
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          3D preview is unavailable
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Use the summary cards below to access every LifeOS module.
        </p>
      </div>
    );
  }

  return (
    <div
      onPointerDown={() => {
        if (!hasInteracted) setHasInteracted(true);
      }}
      className="relative h-[38vh] min-h-[260px] w-full overflow-hidden rounded-b-3xl bg-gradient-to-b from-[var(--bg-diorama-top)] to-[var(--bg-diorama-bottom)] transition-colors duration-300"
    >
      <Canvas
        frameloop="demand"
        dpr={[1, 1.75]}
        camera={{ position: [0, 3.15, 5.1], fov: 36 }}
        onCreated={({ gl }) => {
          const canvas = gl.domElement;
          const handleLost = (event: Event) => {
            event.preventDefault();
            setContextLost(true);
          };
          canvas.addEventListener('webglcontextlost', handleLost, { once: true });
        }}
      >
        <DeskDiorama
          heroState={heroState}
          theme={theme}
          selectedObject={selectedObject}
          onSelectObject={(id) => onSelectObject(id)}
          onToggleTheme={onToggleTheme}
          onDragCordChange={setIsDraggingCord}
        />
        <OrbitControls
          ref={controlsRef}
          enabled={!isDraggingCord}
          enableZoom
          minDistance={2.1}
          maxDistance={6.6}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minAzimuthAngle={-0.65}
          maxAzimuthAngle={0.65}
          minPolarAngle={0.62}
          maxPolarAngle={1.3}
        />
        <CameraFocusRig
          controlsRef={controlsRef}
          focusTarget={selectedObject}
          resetSignal={resetSignal}
        />
      </Canvas>

      {/* Reset camera button when zoomed into an object */}
      {selectedObject ? (
        <button
          type="button"
          onClick={() => {
            onSelectObject(null);
            setResetSignal((n) => n + 1);
          }}
          className="absolute right-4 bottom-8 inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface)]/90 px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] shadow-xs transition active:scale-[0.97]"
        >
          <RotateCcw className="h-3 w-3" />
          Reset view
        </button>
      ) : null}

      {/* Subtle auto-fading gesture hint */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-7 flex justify-center transition-opacity duration-500',
          hasInteracted ? 'opacity-0' : 'opacity-85',
        )}
      >
        <span className="rounded-full bg-[var(--bg-surface)]/75 px-2.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
          Tap object to zoom • Pinch to zoom • Pull lamp cord for {theme === 'dark' ? 'light' : 'dark'} mode
        </span>
      </div>
    </div>
  );
}
