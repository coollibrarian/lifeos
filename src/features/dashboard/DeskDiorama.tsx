import { useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

import { DeskLampWithCord } from './DeskLampWithCord';
import type { ReactNode } from 'react';
import type { DashboardHeroState, DioramaObjectId } from '@/types';

interface DeskDioramaProps {
  heroState: DashboardHeroState;
  theme: 'light' | 'dark';
  selectedObject: DioramaObjectId | null;
  onSelectObject: (id: DioramaObjectId) => void;
  onToggleTheme: () => void;
  onDragCordChange: (isDragging: boolean) => void;
}

const CLAY_MATERIAL = {
  roughness: 0.78,
  metalness: 0.04,
} as const;

const METAL_COIN_MATERIAL = {
  roughness: 0.55,
  metalness: 0.18,
} as const;

interface InteractiveGroupProps {
  id: DioramaObjectId;
  position: [number, number, number];
  isSelected: boolean;
  onSelect: (id: DioramaObjectId) => void;
  children: ReactNode;
}

function InteractiveGroup({
  id,
  position,
  isSelected,
  onSelect,
  children,
}: InteractiveGroupProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { invalidate } = useThree();

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    const target = isSelected ? 1.09 : 1.0;
    const next = THREE.MathUtils.lerp(group.scale.x, target, 0.22);
    if (Math.abs(next - target) > 0.002) {
      group.scale.setScalar(next);
      invalidate();
    } else if (group.scale.x !== target) {
      group.scale.setScalar(target);
    }
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta > 6) return;
    onSelect(id);
    invalidate();
  };

  return (
    <group
      ref={groupRef}
      position={position}
      onClick={handleClick}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {children}
    </group>
  );
}

function BlobShadow({ radius = 0.42, y = 0.006 }: { radius?: number; y?: number }) {
  return (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[radius, 24]} />
      <meshBasicMaterial color="#1f2937" transparent opacity={0.14} depthWrite={false} />
    </mesh>
  );
}

export function DeskDiorama({
  heroState,
  theme,
  selectedObject,
  onSelectObject,
  onToggleTheme,
  onDragCordChange,
}: DeskDioramaProps) {
  const isDark = theme === 'dark';

  const coinCount = Math.min(
    7,
    Math.max(1, Math.round(1 + heroState.budgetHealthRatio * 6)),
  );
  const showPriorityTag = heroState.highPriorityWishlistCount > 0;
  const showDeclutterBox = heroState.pendingDeclutterCount > 0;

  return (
    <>
      {/* Light mode: bright warm daytime | Dark mode: dim cool ambient illuminated by warm lamp */}
      <hemisphereLight
        args={[isDark ? '#334155' : '#fef9ed', isDark ? '#0f172a' : '#e7ded2', isDark ? 0.42 : 0.95]}
      />
      <directionalLight
        position={[3.8, 5.4, 3.6]}
        intensity={isDark ? 0.35 : 1.15}
        color={isDark ? '#94a3b8' : '#fff7ed'}
      />
      <directionalLight
        position={[-3.2, 2.2, -2.5]}
        intensity={isDark ? 0.18 : 0.3}
        color={isDark ? '#475569' : '#f1f5f9'}
      />

      {/* Tilted isometric floating desk slab (no cut-off legs) */}
      <group position={[0, -0.18, 0]} rotation={[0.04, -0.42, 0]}>
        {/* Main rounded floating clay slab */}
        <RoundedBox args={[4.5, 0.34, 2.6]} radius={0.11} smoothness={4} position={[0, -0.17, 0]}>
          <meshStandardMaterial color={isDark ? '#cfc2ae' : '#f5ede0'} {...CLAY_MATERIAL} />
        </RoundedBox>
        {/* Subtle bottom thickness lip for grounded floating feel */}
        <RoundedBox args={[4.28, 0.08, 2.38]} radius={0.04} smoothness={2} position={[0, -0.35, 0]}>
          <meshStandardMaterial color={isDark ? '#9c907f' : '#e5d9c6'} {...CLAY_MATERIAL} />
        </RoundedBox>

        {/* Forest green desk mat */}
        <RoundedBox args={[2.58, 0.03, 1.48]} radius={0.015} smoothness={3} position={[0, 0.015, 0.12]}>
          <meshStandardMaterial color="#2f5d50" {...CLAY_MATERIAL} />
        </RoundedBox>

        {/* Soft floating shadow underneath */}
        <mesh position={[0, -0.58, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.9, 3.0]} />
          <meshBasicMaterial
            color="#000000"
            transparent
            opacity={isDark ? 0.28 : 0.08}
            depthWrite={false}
          />
        </mesh>

        {/* Non-interactive micro decor: Mini succulent pot (back-left) */}
        <group position={[-1.72, 0.01, -0.78]}>
          <BlobShadow radius={0.26} />
          <mesh position={[0, 0.13, 0]}>
            <cylinderGeometry args={[0.16, 0.12, 0.26, 16]} />
            <meshStandardMaterial color="#e07a5f" {...CLAY_MATERIAL} />
          </mesh>
          <mesh position={[0, 0.28, 0]}>
            <sphereGeometry args={[0.14, 12, 10]} />
            <meshStandardMaterial color="#4e8068" {...CLAY_MATERIAL} />
          </mesh>
          <mesh position={[0.09, 0.31, 0.05]}>
            <sphereGeometry args={[0.085, 10, 8]} />
            <meshStandardMaterial color="#679b80" {...CLAY_MATERIAL} />
          </mesh>
        </group>

        {/* Non-interactive micro decor: Mini ceramic mug (front-right corner) */}
        <group position={[1.76, 0.01, 0.86]}>
          <BlobShadow radius={0.22} />
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.12, 0.11, 0.24, 18]} />
            <meshStandardMaterial color="#faf8f5" {...CLAY_MATERIAL} />
          </mesh>
          <mesh position={[0.12, 0.12, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.065, 0.02, 8, 14, Math.PI]} />
            <meshStandardMaterial color="#faf8f5" {...CLAY_MATERIAL} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.095, 0.095, 0.02, 16]} />
            <meshStandardMaterial color="#7c4a32" {...CLAY_MATERIAL} />
          </mesh>
        </group>

        {/* 1. FINANCE: Coin Stack + Savings Block */}
        <InteractiveGroup
          id="finance"
          position={[-1.44, 0.02, 0.36]}
          isSelected={selectedObject === 'finance'}
          onSelect={onSelectObject}
        >
          <BlobShadow radius={0.48} />
          <RoundedBox args={[0.38, 0.26, 0.34]} radius={0.05} smoothness={3} position={[0.18, 0.13, -0.14]}>
            <meshStandardMaterial color="#10b981" {...CLAY_MATERIAL} />
          </RoundedBox>
          {Array.from({ length: coinCount }).map((_, index) => (
            <mesh
              key={index}
              position={[-0.12 + (index % 2) * 0.03, 0.04 + index * 0.075, 0.1]}
            >
              <cylinderGeometry args={[0.19, 0.19, 0.065, 22]} />
              <meshStandardMaterial color="#eab308" {...METAL_COIN_MATERIAL} />
            </mesh>
          ))}
        </InteractiveGroup>

        {/* 2. WISHLIST: Two-piece Clay Gift Box + Clean Ribbons + Sculpted Bow + Priority Tag */}
        <InteractiveGroup
          id="wishlist"
          position={[-0.48, 0.03, -0.26]}
          isSelected={selectedObject === 'wishlist'}
          onSelect={onSelectObject}
        >
          <BlobShadow radius={0.46} y={0.008} />
          {/* Base Box */}
          <RoundedBox args={[0.52, 0.32, 0.46]} radius={0.04} smoothness={3} position={[0, 0.16, 0]}>
            <meshStandardMaterial color="#faf3eb" {...CLAY_MATERIAL} />
          </RoundedBox>
          {/* Overhanging Lid */}
          <RoundedBox args={[0.58, 0.1, 0.52]} radius={0.035} smoothness={3} position={[0, 0.34, 0]}>
            <meshStandardMaterial color="#f5e6d3" {...CLAY_MATERIAL} />
          </RoundedBox>
          {/* Flush non-clipping vertical ribbons on base */}
          <mesh position={[0, 0.16, 0]}>
            <boxGeometry args={[0.532, 0.31, 0.085]} />
            <meshStandardMaterial color="#e07a5f" {...CLAY_MATERIAL} />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <boxGeometry args={[0.085, 0.31, 0.472]} />
            <meshStandardMaterial color="#e07a5f" {...CLAY_MATERIAL} />
          </mesh>
          {/* Flush non-clipping ribbons over the lid */}
          <mesh position={[0, 0.345, 0]}>
            <boxGeometry args={[0.592, 0.105, 0.088]} />
            <meshStandardMaterial color="#e07a5f" {...CLAY_MATERIAL} />
          </mesh>
          <mesh position={[0, 0.345, 0]}>
            <boxGeometry args={[0.088, 0.105, 0.532]} />
            <meshStandardMaterial color="#e07a5f" {...CLAY_MATERIAL} />
          </mesh>
          {/* Sculpted 4-part bow resting snugly on lid */}
          <group position={[0, 0.415, 0]}>
            {/* Center knot */}
            <mesh position={[0, 0.015, 0]}>
              <sphereGeometry args={[0.042, 14, 12]} />
              <meshStandardMaterial color="#c8644a" {...CLAY_MATERIAL} />
            </mesh>
            {/* Left & Right Bow Loops */}
            <mesh position={[-0.085, 0.045, 0]} rotation={[0.18, 0, 0.42]}>
              <torusGeometry args={[0.068, 0.024, 10, 20]} />
              <meshStandardMaterial color="#e07a5f" {...CLAY_MATERIAL} />
            </mesh>
            <mesh position={[0.085, 0.045, 0]} rotation={[0.18, 0, -0.42]}>
              <torusGeometry args={[0.068, 0.024, 10, 20]} />
              <meshStandardMaterial color="#e07a5f" {...CLAY_MATERIAL} />
            </mesh>
            {/* Small front ribbon tails */}
            <mesh position={[-0.055, -0.012, 0.11]} rotation={[0.08, -0.35, 0]}>
              <boxGeometry args={[0.042, 0.014, 0.16]} />
              <meshStandardMaterial color="#e07a5f" {...CLAY_MATERIAL} />
            </mesh>
            <mesh position={[0.055, -0.012, 0.11]} rotation={[0.08, 0.35, 0]}>
              <boxGeometry args={[0.042, 0.014, 0.16]} />
              <meshStandardMaterial color="#e07a5f" {...CLAY_MATERIAL} />
            </mesh>
          </group>
          {/* Priority Tag positioned completely outside the lid overhang (zero clipping) */}
          {showPriorityTag ? (
            <group position={[0.37, 0.25, 0.22]} rotation={[0.08, 0.48, -0.12]}>
              <RoundedBox args={[0.15, 0.2, 0.024]} radius={0.02} smoothness={2}>
                <meshStandardMaterial color="#f59e0b" {...CLAY_MATERIAL} />
              </RoundedBox>
              <mesh position={[0, 0.068, 0.015]}>
                <cylinderGeometry args={[0.016, 0.016, 0.008, 12]} />
                <meshStandardMaterial color="#faf3eb" {...CLAY_MATERIAL} />
              </mesh>
            </group>
          ) : null}
        </InteractiveGroup>

        {/* 3. DECLUTTER: Cardboard Box (hidden when pendingDeclutterCount == 0) */}
        {showDeclutterBox ? (
          <InteractiveGroup
            id="declutter"
            position={[1.52, 0.02, -0.58]}
            isSelected={selectedObject === 'declutter'}
            onSelect={onSelectObject}
          >
            <BlobShadow radius={0.46} />
            <RoundedBox args={[0.62, 0.46, 0.56]} radius={0.04} smoothness={2} position={[0, 0.23, 0]}>
              <meshStandardMaterial color="#c99b6d" {...CLAY_MATERIAL} />
            </RoundedBox>
            <mesh position={[-0.24, 0.5, 0]} rotation={[0, 0, 0.5]}>
              <boxGeometry args={[0.24, 0.035, 0.52]} />
              <meshStandardMaterial color="#d8af84" {...CLAY_MATERIAL} />
            </mesh>
            <mesh position={[0.24, 0.5, 0]} rotation={[0, 0, -0.5]}>
              <boxGeometry args={[0.24, 0.035, 0.52]} />
              <meshStandardMaterial color="#d8af84" {...CLAY_MATERIAL} />
            </mesh>
          </InteractiveGroup>
        ) : null}

        {/* 4. FOCUS + THEME SWITCH: Interactive Pull-Cord Desk Lamp */}
        <DeskLampWithCord
          theme={theme}
          focusProgressRatio={heroState.focusProgressRatio}
          isSelected={selectedObject === 'focus'}
          onToggleTheme={onToggleTheme}
          onSelectFocus={() => onSelectObject('focus')}
          onDragCordChange={onDragCordChange}
        />

        {/* 5. LOGBOOK: Journal + Pen + Flush Completion Seal */}
        <InteractiveGroup
          id="logbook"
          position={[0.32, 0.03, 0.3]}
          isSelected={selectedObject === 'logbook'}
          onSelect={onSelectObject}
        >
          <BlobShadow radius={0.5} y={0.008} />
          <group rotation={[0, -0.14, 0]}>
            <RoundedBox args={[0.66, 0.11, 0.86]} radius={0.03} smoothness={3} position={[0, 0.055, 0]}>
              <meshStandardMaterial
                color={heroState.hasLogbookToday ? '#3b82f6' : '#d6d3d1'}
                {...CLAY_MATERIAL}
              />
            </RoundedBox>
            <RoundedBox args={[0.6, 0.075, 0.8]} radius={0.015} smoothness={2} position={[0.015, 0.055, 0]}>
              <meshStandardMaterial color="#fffaf0" {...CLAY_MATERIAL} />
            </RoundedBox>
            {heroState.hasLogbookToday ? (
              <mesh position={[-0.2, 0.122, -0.28]}>
                <cylinderGeometry args={[0.072, 0.072, 0.024, 24]} />
                <meshStandardMaterial color="#22c55e" roughness={0.62} metalness={0.06} />
              </mesh>
            ) : null}
          </group>
          <mesh position={[0.42, 0.04, 0.08]} rotation={[Math.PI / 2, 0, -0.3]}>
            <cylinderGeometry args={[0.024, 0.024, 0.66, 12]} />
            <meshStandardMaterial color="#e07a5f" {...CLAY_MATERIAL} />
          </mesh>
        </InteractiveGroup>
      </group>
    </>
  );
}
