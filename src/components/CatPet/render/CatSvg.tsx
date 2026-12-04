import React, { useEffect } from 'react';
import {
  CatBehaviorState,
  GrowthStage,
  OutfitThemeId,
} from '../types';

export interface CatSvgProps {
  coat: OutfitThemeId;
  stage: GrowthStage;
  state: CatBehaviorState;
  facing: 1 | -1; // 1 = 朝右, -1 = 朝左
  wallSide?: 'left' | 'right' | null;
  tiltDeg?: number;
  pupilOffset?: { x: number; y: number };
  isBlinking?: boolean;
  isHungry?: boolean;
  animPhase?: number;
}

const ALL_SPRITE_URLS = [
  '/sprites/mini/cheerful.png',
  '/sprites/mini/winking.png',
  '/sprites/mini/blushing.png',
  '/sprites/mini/pouting.png',
  '/sprites/mini/curious.png',
  '/sprites/mini/sleepy.png',
  '/sprites/mini/calm.png',
  '/sprites/mini/smiling.png',
  '/sprites/xiao/happy.png',
  '/sprites/xiao/laughing.png',
  '/sprites/xiao/surprised.png',
  '/sprites/xiao/pouting.png',
  '/sprites/xiao/curious.png',
  '/sprites/xiao/sleepy.png',
  '/sprites/da/cheerful.png',
  '/sprites/da/shocked.png',
  '/sprites/da/crying.png',
  '/sprites/da/mischievous.png',
  '/sprites/da/sleeping.png',
  '/sprites/da/angry.png',
];

let spritesPreloaded = false;

function getSpriteSrc(
  stage: GrowthStage,
  state: CatBehaviorState,
  isHungry: boolean,
  isBlinking: boolean
): string {
  if (stage === 'mini') {
    switch (state) {
      case 'sleeping':
        return '/sprites/mini/sleepy.png';
      case 'dragged':
        return '/sprites/mini/pouting.png';
      case 'petted':
      case 'grooming':
        return '/sprites/mini/blushing.png';
      case 'eating':
        return '/sprites/mini/winking.png';
      case 'pre_jump':
        return '/sprites/mini/curious.png';
      case 'walking':
      case 'seeking_target':
      case 'jumping':
      case 'falling':
      case 'playing_toy':
      case 'wall_climbing':
        return '/sprites/mini/cheerful.png';
      case 'idle':
      default:
        if (isHungry) return '/sprites/mini/pouting.png';
        return isBlinking ? '/sprites/mini/winking.png' : '/sprites/mini/smiling.png';
    }
  }

  if (stage === 'xiao') {
    switch (state) {
      case 'sleeping':
        return '/sprites/xiao/sleepy.png';
      case 'dragged':
        return '/sprites/xiao/surprised.png';
      case 'petted':
      case 'grooming':
      case 'eating':
      case 'playing_toy':
      case 'jumping':
      case 'wall_climbing':
        return '/sprites/xiao/laughing.png';
      case 'pre_jump':
        return '/sprites/xiao/curious.png';
      case 'walking':
      case 'seeking_target':
      case 'falling':
        return '/sprites/xiao/happy.png';
      case 'idle':
      default:
        if (isHungry) return '/sprites/xiao/pouting.png';
        return '/sprites/xiao/happy.png';
    }
  }

  switch (state) {
    case 'sleeping':
      return '/sprites/da/sleeping.png';
    case 'dragged':
      return '/sprites/da/shocked.png';
    case 'petted':
    case 'grooming':
    case 'eating':
    case 'playing_toy':
    case 'jumping':
    case 'walking':
    case 'seeking_target':
    case 'wall_climbing':
      return '/sprites/da/cheerful.png';
    case 'pre_jump':
    case 'falling':
      return '/sprites/da/mischievous.png';
    case 'idle':
    default:
      if (isHungry) return '/sprites/da/angry.png';
      return '/sprites/da/mischievous.png';
  }
}

export const CatSvg: React.FC<CatSvgProps> = ({
  stage,
  state,
  facing,
  wallSide = null,
  tiltDeg = 0,
  isBlinking = false,
  isHungry = false,
  animPhase = 0,
}) => {
  useEffect(() => {
    if (spritesPreloaded) return;
    spritesPreloaded = true;
    ALL_SPRITE_URLS.forEach((url) => {
      const img = new Image();
      img.src = url;
    });
  }, []);

  const src = getSpriteSrc(stage, state, isHungry, isBlinking);
  const displayHeight = stage === 'mini' ? 104 : stage === 'xiao' ? 124 : 132;

  const isMoving =
    state === 'walking' ||
    state === 'seeking_target' ||
    state === 'playing_toy';

  let tx = 0;
  let ty = 0;
  let sx = 1;
  let sy = 1;
  let rot = tiltDeg;

  if (state === 'wall_climbing' && wallSide) {
    rot = wallSide === 'left' ? -76 : 76;
    ty = Math.sin(animPhase * 0.55) * 4;
  } else if (state === 'pre_jump') {
    sx = 1.12;
    sy = 0.84;
    ty = 4;
  } else if (state === 'jumping' || state === 'falling') {
    sx = 0.93;
    sy = 1.07;
  } else if (state === 'dragged') {
    sx = 0.94;
    sy = 1.06;
  } else if (isMoving) {
    const hop = Math.abs(Math.sin(animPhase * 0.45));
    ty = -hop * 9.5;
    rot = Math.sin(animPhase * 0.45) * 6.5;
    sx = 1 + (0.5 - hop) * 0.06;
    sy = 1 - (0.5 - hop) * 0.06;
  } else if (state === 'eating') {
    const munch = Math.abs(Math.sin(animPhase * 0.52));
    sx = 1 + munch * 0.05;
    sy = 1 - munch * 0.05;
  } else if (state === 'petted' || state === 'grooming') {
    rot = Math.sin(animPhase * 0.35) * 4.5;
    sx = 1.03;
    sy = 0.98;
  } else if (state === 'sleeping') {
    const slowBreath = Math.sin(animPhase * 0.08);
    sx = 1 + slowBreath * 0.025;
    sy = 1 - slowBreath * 0.02;
  } else {
    const breath = Math.sin(animPhase * 0.1);
    sx = 1 - breath * 0.015;
    sy = 1 + breath * 0.022;
  }

  return (
    <div
      className="cat-pet-sprite-wrap"
      style={{
        position: 'relative',
        height: displayHeight,
        display: 'inline-flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        transformOrigin: 'bottom center',
        transform: `translate(${tx}px, ${ty}px) rotate(${rot}deg) scale(${facing * sx}, ${sy})`,
        willChange: 'transform',
        filter:
          state === 'dragged'
            ? 'drop-shadow(0 12px 14px rgba(74, 53, 44, 0.22))'
            : 'drop-shadow(0 4px 6px rgba(74, 53, 44, 0.14))',
      }}
    >
      <img
        src={src}
        alt={stage}
        draggable={false}
        style={{
          height: '100%',
          width: 'auto',
          display: 'block',
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      />
    </div>
  );
};
