import { MutableRefObject, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveToolMode,
  CatBehaviorState,
  FloatingParticle,
  GrowthStage,
  PerchPlatform,
  WorldFoodEntity,
  YarnBallEntity,
} from '../types';

const GRAVITY = 1500; // px/s^2
const FLOOR_MARGIN = 6;

export interface CatRenderSnapshot {
  x: number;
  y: number;
  state: CatBehaviorState;
  facing: 1 | -1;
  wallSide: 'left' | 'right' | null;
  tiltDeg: number;
  pupilOffset: { x: number; y: number };
  isBlinking: boolean;
  animPhase: number;
  foods: WorldFoodEntity[];
  yarnBall: YarnBallEntity | null;
  particles: FloatingParticle[];
  laserPos: { x: number; y: number } | null;
}

interface UseCatPhysicsParams {
  adopted: boolean;
  stage: GrowthStage;
  sleepMode: boolean;
  energy: number;
  activeTool: ActiveToolMode;
  coatBaseColor: string;
  platformsRef: MutableRefObject<PerchPlatform[]>;
  onEatFood: (kind: 'kibble' | 'fish') => void;
  onPetSuccess: () => void;
  onBrushComplete: () => void;
  onPlayToyTick: () => void;
}

export function useCatPhysics({
  adopted,
  stage,
  sleepMode,
  energy,
  activeTool,
  coatBaseColor,
  platformsRef,
  onEatFood,
  onPetSuccess,
  onBrushComplete,
  onPlayToyTick,
}: UseCatPhysicsParams) {
  const callbacksRef = useRef({
    onEatFood,
    onPetSuccess,
    onBrushComplete,
    onPlayToyTick,
  });
  callbacksRef.current = {
    onEatFood,
    onPetSuccess,
    onBrushComplete,
    onPlayToyTick,
  };

  const configRef = useRef({
    adopted,
    stage,
    sleepMode,
    energy,
    activeTool,
    coatBaseColor,
  });
  configRef.current = {
    adopted,
    stage,
    sleepMode,
    energy,
    activeTool,
    coatBaseColor,
  };

  // 核心物理可变状态集中在单个 ref，60fps 更新顺滑无闭包陈旧问题
  const simRef = useRef({
    x: typeof window !== 'undefined' ? window.innerWidth - 140 : 600,
    y: typeof window !== 'undefined' ? window.innerHeight - FLOOR_MARGIN : 500,
    vx: 0,
    vy: 0,
    facing: -1 as 1 | -1,
    state: 'idle' as CatBehaviorState,
    stateTimer: 1.8,
    wallSide: null as 'left' | 'right' | null,
    wallTargetY: 220,
    tiltDeg: 0,
    attachedEl: null as HTMLElement | null,
    attachedRatio: 0.5,
    walkTargetX: 400,
    jumpPlan: null as {
      startX: number;
      startY: number;
      targetX: number;
      targetY: number;
      targetEl: HTMLElement | null;
      duration: number;
      elapsed: number;
    } | null,
    mouseX: typeof window !== 'undefined' ? window.innerWidth / 2 : 400,
    mouseY: typeof window !== 'undefined' ? window.innerHeight / 2 : 300,
    isDragging: false,
    lastDragX: 0,
    lastDragY: 0,
    petStrokeAcc: 0,
    brushStrokeAcc: 0,
    lastHoverX: null as number | null,
    animPhase: 0,
    blinkTimer: 3.2,
    isBlinking: false,
    zzzTimer: 0,
    playRewardAcc: 0,
    foods: [] as WorldFoodEntity[],
    yarnBall: null as YarnBallEntity | null,
    particles: [] as FloatingParticle[],
    nextParticleId: 1,
  });

  const [snapshot, setSnapshot] = useState<CatRenderSnapshot>(() => ({
    x: simRef.current.x,
    y: simRef.current.y,
    state: 'idle',
    facing: -1,
    wallSide: null,
    tiltDeg: 0,
    pupilOffset: { x: 0, y: 0 },
    isBlinking: false,
    animPhase: 0,
    foods: [],
    yarnBall: null,
    particles: [],
    laserPos: null,
  }));

  const spawnParticle = useCallback(
    (
      kind: FloatingParticle['kind'],
      x: number,
      y: number,
      color?: string
    ) => {
      const s = simRef.current;
      s.particles.push({
        id: s.nextParticleId++,
        kind,
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 32,
        vy: -38 - Math.random() * 28,
        color,
        createdAt: performance.now(),
      });
    },
    []
  );

  // 投放实体猫粮或小鱼干
  const dropFood = useCallback((kind: 'kibble' | 'fish') => {
    const s = simRef.current;
    const vw = window.innerWidth;
    const offset = (s.facing === 1 ? 1 : -1) * (75 + Math.random() * 65);
    const spawnX = Math.max(48, Math.min(vw - 48, s.x + offset));
    const spawnY = Math.max(60, s.y - 110);

    s.foods.push({
      id: `food-${Date.now()}-${Math.random()}`,
      kind,
      x: spawnX,
      y: spawnY,
      vy: 0,
      landed: false,
      attachedElement: null,
      offsetRatio: 0.5,
    });

    if (s.state !== 'dragged' && !configRef.current.sleepMode) {
      s.wallSide = null;
      s.state = 'seeking_target';
    }
  }, []);

  // 抛出弹跳毛线球
  const throwYarnBall = useCallback(() => {
    const s = simRef.current;
    const dir = s.x < window.innerWidth / 2 ? 1 : -1;
    s.yarnBall = {
      x: s.x + dir * 24,
      y: Math.max(80, s.y - 70),
      vx: dir * (280 + Math.random() * 140),
      vy: -360,
      rotation: 0,
      createdAt: performance.now(),
    };
    if (s.state !== 'dragged' && !configRef.current.sleepMode) {
      s.wallSide = null;
      s.state = 'playing_toy';
    }
  }, []);

  // 拎起后颈开始拖拽
  const beginDrag = useCallback((clientX: number, clientY: number) => {
    const s = simRef.current;
    s.isDragging = true;
    s.attachedEl = null;
    s.wallSide = null;
    s.jumpPlan = null;
    s.state = 'dragged';
    s.lastDragX = clientX;
    s.lastDragY = clientY;
    s.vx = 0;
    s.vy = 0;
  }, []);

  const updateDrag = useCallback((clientX: number, clientY: number) => {
    const s = simRef.current;
    if (!s.isDragging) return;
    const dx = clientX - s.lastDragX;
    const dy = clientY - s.lastDragY;
    s.vx = dx * 28;
    s.vy = dy * 28;
    s.tiltDeg = Math.max(-30, Math.min(30, dx * 1.4));
    s.x = Math.max(28, Math.min(window.innerWidth - 28, clientX));
    // 鼠标拎着后颈，猫爪自然垂在光标下方约 50px 处
    s.y = Math.max(65, Math.min(window.innerHeight - FLOOR_MARGIN, clientY + 50));
    s.lastDragX = clientX;
    s.lastDragY = clientY;
  }, []);

  const endDrag = useCallback(() => {
    const s = simRef.current;
    if (!s.isDragging) return;
    s.isDragging = false;
    s.tiltDeg = 0;
    s.vx = Math.max(-420, Math.min(420, s.vx * 0.45));
    s.vy = Math.max(-320, Math.min(300, s.vy * 0.35));
    s.state = 'falling';
  }, []);

  // 鼠标在小猫身上划动（摸头或梳毛）
  const handleBodyPointerMove = useCallback(
    (clientX: number, clientY: number) => {
      const s = simRef.current;
      if (s.isDragging || configRef.current.sleepMode) return;

      if (s.lastHoverX !== null) {
        const delta = Math.abs(clientX - s.lastHoverX);
        if (configRef.current.activeTool === 'brush') {
          s.brushStrokeAcc += delta;
          if (s.brushStrokeAcc > 46) {
            s.brushStrokeAcc = 0;
            s.state = 'grooming';
            s.stateTimer = 0.9;
            spawnParticle('fur', clientX, clientY - 12, configRef.current.coatBaseColor);
            s.petStrokeAcc += 35;
            if (s.petStrokeAcc >= 140) {
              s.petStrokeAcc = 0;
              spawnParticle('fish', s.x, s.y - 75);
              callbacksRef.current.onBrushComplete();
            }
          }
        } else if (configRef.current.activeTool === 'none') {
          s.petStrokeAcc += delta;
          if (s.petStrokeAcc > 95) {
            s.petStrokeAcc = 0;
            if (s.state === 'idle' || s.state === 'walking' || s.state === 'petted') {
              s.state = 'petted';
              s.stateTimer = 1.2;
            }
            spawnParticle('heart', s.x, s.y - 72);
            callbacksRef.current.onPetSuccess();
          }
        }
      }
      s.lastHoverX = clientX;
    },
    [spawnParticle]
  );

  const resetBodyHover = useCallback(() => {
    simRef.current.lastHoverX = null;
  }, []);

  // 开箱领养瞬间向上欢快跳出
  const triggerAdoptPop = useCallback(() => {
    const s = simRef.current;
    s.x = window.innerWidth - 120;
    s.y = window.innerHeight - FLOOR_MARGIN - 20;
    s.vx = -95;
    s.vy = -420;
    s.attachedEl = null;
    s.state = 'falling';
    for (let i = 0; i < 6; i++) {
      spawnParticle('sparkle', s.x, s.y - 40);
    }
  }, [spawnParticle]);

  // 全局鼠标坐标监听（用于眼神跟随与激光笔红点引导）
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      simRef.current.mouseX = e.clientX;
      simRef.current.mouseY = e.clientY;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  // 60fps 主物理与状态机循环
  useEffect(() => {
    if (!adopted) return;

    let rafId = 0;
    let lastTime = performance.now();

    const startJumpTo = (
      targetX: number,
      targetY: number,
      targetEl: HTMLElement | null
    ) => {
      const s = simRef.current;
      const dist = Math.hypot(targetX - s.x, targetY - s.y);
      const duration = Math.max(0.42, Math.min(0.72, dist / 560));
      s.facing = targetX >= s.x ? 1 : -1;
      s.attachedEl = null;
      s.wallSide = null;
      s.jumpPlan = {
        startX: s.x,
        startY: s.y,
        targetX,
        targetY,
        targetEl,
        duration,
        elapsed: 0,
      };
      s.state = 'pre_jump';
      s.stateTimer = 0.3;
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = simRef.current;
      const cfg = configRef.current;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const floorY = vh - FLOOR_MARGIN;
      const platforms = platformsRef.current;

      s.animPhase += dt * 18;

      // 自然眨眼计时器
      s.blinkTimer -= dt;
      if (s.blinkTimer <= 0) {
        if (!s.isBlinking) {
          s.isBlinking = true;
          s.blinkTimer = 0.14;
        } else {
          s.isBlinking = false;
          s.blinkTimer = 2.6 + Math.random() * 3.8;
        }
      }

      // 1. 更新粒子生命周期
      s.particles = s.particles
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
        }))
        .filter((p) => now - p.createdAt < 1150);

      // 2. 更新世界猫粮实体下落与平台吸附
      s.foods.forEach((food) => {
        if (!food.landed) {
          const prevY = food.y;
          food.vy += GRAVITY * dt;
          food.y += food.vy * dt;

          // 检查是否落在卡片跳台上
          for (const p of platforms) {
            if (
              food.x >= p.left + 16 &&
              food.x <= p.right - 16 &&
              prevY <= p.top + 4 &&
              food.y >= p.top
            ) {
              food.y = p.top;
              food.vy = 0;
              food.landed = true;
              food.attachedElement = p.element;
              const rect = p.element.getBoundingClientRect();
              food.offsetRatio =
                rect.width > 0 ? (food.x - rect.left) / rect.width : 0.5;
              break;
            }
          }

          if (!food.landed && food.y >= floorY) {
            food.y = floorY;
            food.vy = 0;
            food.landed = true;
          }
        } else if (food.attachedElement) {
          const rect = food.attachedElement.getBoundingClientRect();
          if (rect.top < 40 || rect.top > vh + 10 || rect.width < 20) {
            food.attachedElement = null;
            food.landed = false;
          } else {
            food.y = rect.top;
            food.x = rect.left + (food.offsetRatio ?? 0.5) * rect.width;
          }
        }
      });

      // 3. 更新毛线球弹跳物理
      if (s.yarnBall) {
        if (now - s.yarnBall.createdAt > 14000) {
          s.yarnBall = null;
        } else {
          const yb = s.yarnBall;
          const prevY = yb.y;
          yb.vy += GRAVITY * 0.85 * dt;
          yb.x += yb.vx * dt;
          yb.y += yb.vy * dt;
          yb.rotation += yb.vx * dt * 1.4;

          if (yb.x <= 20) {
            yb.x = 20;
            yb.vx = Math.abs(yb.vx) * 0.82;
          } else if (yb.x >= vw - 20) {
            yb.x = vw - 20;
            yb.vx = -Math.abs(yb.vx) * 0.82;
          }

          // 与卡片跳台弹性碰撞
          if (yb.vy > 0) {
            for (const p of platforms) {
              if (
                yb.x >= p.left &&
                yb.x <= p.right &&
                prevY <= p.top &&
                yb.y >= p.top
              ) {
                yb.y = p.top;
                yb.vy = -Math.abs(yb.vy) * 0.68;
                yb.vx *= 0.94;
                break;
              }
            }
          }

          if (yb.y >= floorY) {
            yb.y = floorY;
            yb.vy = Math.abs(yb.vy) > 90 ? -Math.abs(yb.vy) * 0.68 : 0;
            yb.vx *= 0.96;
          }
        }
      }

      // 4. 若当前吸附在某个 DOM 元素上，实时同步滚动位置，越界则自然跳落
      if (
        s.attachedEl &&
        s.state !== 'dragged' &&
        s.state !== 'jumping' &&
        s.state !== 'falling'
      ) {
        if (!document.body.contains(s.attachedEl)) {
          s.attachedEl = null;
          s.state = 'falling';
        } else {
          const rect = s.attachedEl.getBoundingClientRect();
          if (rect.top < 46 || rect.top > vh + 12 || rect.width < 60) {
            s.attachedEl = null;
            s.vy = -60;
            s.state = 'falling';
          } else {
            s.y = rect.top + 3;
            s.x = Math.max(
              rect.left + 28,
              Math.min(rect.right - 28, rect.left + s.attachedRatio * rect.width)
            );
          }
        }
      }

      // 5. 免打扰睡眠模式处理
      if (cfg.sleepMode && s.state !== 'dragged') {
        const sleepSpotX = vw - 76;
        if (s.attachedEl || s.y < floorY - 4) {
          s.attachedEl = null;
          s.wallSide = null;
          s.state = 'falling';
        } else if (Math.abs(s.x - sleepSpotX) > 14) {
          s.state = 'walking';
          const dir = sleepSpotX > s.x ? 1 : -1;
          s.facing = dir;
          s.x += dir * 165 * dt;
          s.y = floorY;
        } else {
          s.x = sleepSpotX;
          s.y = floorY;
          s.state = 'sleeping';
          s.zzzTimer -= dt;
          if (s.zzzTimer <= 0) {
            s.zzzTimer = 2.2;
            spawnParticle('zzz', s.x - 10, s.y - 54);
          }
        }
      } else if (!cfg.sleepMode && s.state === 'sleeping') {
        s.state = 'idle';
        s.stateTimer = 1.0;
      }

      // 6. 非睡眠、非拖拽下的主动状态机
      if (!cfg.sleepMode && s.state !== 'dragged') {
        // 高优先级引导：激光笔激活时追逐激光红点
        if (
          cfg.activeTool === 'laser' &&
          s.state !== 'jumping' &&
          s.state !== 'pre_jump' &&
          s.state !== 'falling'
        ) {
          s.wallSide = null;
          s.state = 'playing_toy';
          const dx = s.mouseX - s.x;
          const dy = s.mouseY - s.y;
          if (Math.abs(dx) > 16) {
            s.facing = dx > 0 ? 1 : -1;
            const speed = 260;
            s.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
            if (s.attachedEl) {
              const rect = s.attachedEl.getBoundingClientRect();
              if (s.x < rect.left + 16 || s.x > rect.right - 16) {
                s.attachedEl = null;
                s.state = 'falling';
              } else {
                s.attachedRatio = (s.x - rect.left) / rect.width;
              }
            }
          }
          // 如果激光红点在上方或下方某个跳台/地面附近，蓄力飞扑过去
          if (Math.abs(dy) > 65 && Math.abs(dx) < 340) {
            const targetPlatform = platforms.find(
              (p) =>
                p.element !== s.attachedEl &&
                s.mouseX >= p.left &&
                s.mouseX <= p.right &&
                Math.abs(p.top - s.mouseY) < 85
            );
            if (targetPlatform) {
              const tx = Math.max(
                targetPlatform.left + 32,
                Math.min(targetPlatform.right - 32, s.mouseX)
              );
              startJumpTo(tx, targetPlatform.top + 3, targetPlatform.element);
            } else if (dy > 75 && s.attachedEl) {
              // 激光红点在下方地面或空旷处，直接从高处跳下来追！
              const tx = Math.max(60, Math.min(vw - 60, s.mouseX));
              startJumpTo(tx, floorY, null);
            }
          }
          s.playRewardAcc += dt;
          if (s.playRewardAcc >= 2.8) {
            s.playRewardAcc = 0;
            callbacksRef.current.onPlayToyTick();
          }
        } else if (
          s.yarnBall &&
          s.state !== 'jumping' &&
          s.state !== 'pre_jump' &&
          s.state !== 'falling'
        ) {
          // 追逐毛线球并拍打它（若球掉到下方，主动跳下来追）
          s.state = 'playing_toy';
          const yb = s.yarnBall;
          const dx = yb.x - s.x;
          const dy = yb.y - s.y;
          if (dy > 65 && s.attachedEl) {
            startJumpTo(
              Math.max(50, Math.min(vw - 50, yb.x)),
              Math.min(floorY, yb.y),
              null
            );
          } else if (Math.abs(dx) > 22) {
            s.facing = dx > 0 ? 1 : -1;
            s.x += Math.sign(dx) * 235 * dt;
            if (s.attachedEl) {
              const rect = s.attachedEl.getBoundingClientRect();
              if (s.x < rect.left + 14 || s.x > rect.right - 14) {
                s.attachedEl = null;
                s.state = 'falling';
              } else {
                s.attachedRatio = (s.x - rect.left) / rect.width;
              }
            }
          } else if (Math.abs(yb.y - s.y) < 46) {
            // 拍飞毛线球！
            yb.vx = (s.facing === 1 ? 1 : -1) * (220 + Math.random() * 140);
            yb.vy = -310 - Math.random() * 90;
            spawnParticle('sparkle', yb.x, yb.y - 12);
            callbacksRef.current.onPlayToyTick();
          }
        } else if (
          s.foods.length > 0 &&
          s.state !== 'eating' &&
          s.state !== 'jumping' &&
          s.state !== 'pre_jump' &&
          s.state !== 'falling'
        ) {
          // 自动寻路前往最近的食物
          const targetFood = s.foods[0];
          if (targetFood.landed) {
            s.wallSide = null;
            const dx = targetFood.x - s.x;
            const dy = targetFood.y - s.y;
            if (Math.abs(dy) > 45) {
              startJumpTo(
                targetFood.x,
                targetFood.y,
                targetFood.attachedElement ?? null
              );
            } else if (Math.abs(dx) > 22) {
              s.state = 'seeking_target';
              s.facing = dx > 0 ? 1 : -1;
              s.x += Math.sign(dx) * 210 * dt;
              if (s.attachedEl) {
                const rect = s.attachedEl.getBoundingClientRect();
                s.attachedRatio = (s.x - rect.left) / rect.width;
              }
            } else {
              s.state = 'eating';
              s.stateTimer = 1.6;
            }
          }
        } else {
          // 常规状态机分支
          switch (s.state) {
            case 'eating': {
              s.stateTimer -= dt;
              if (s.stateTimer <= 0) {
                const eaten = s.foods.shift();
                if (eaten) {
                  spawnParticle('heart', s.x, s.y - 68);
                  callbacksRef.current.onEatFood(eaten.kind);
                }
                s.state = 'idle';
                s.stateTimer = 1.5;
              }
              break;
            }

            case 'petted':
            case 'grooming': {
              s.stateTimer -= dt;
              if (s.stateTimer <= 0) {
                s.state = 'idle';
                s.stateTimer = 1.4;
              }
              break;
            }

            case 'pre_jump': {
              s.stateTimer -= dt;
              if (s.stateTimer <= 0) {
                if (s.jumpPlan) {
                  s.state = 'jumping';
                } else {
                  s.state = 'idle';
                }
              }
              break;
            }

            case 'jumping': {
              const plan = s.jumpPlan;
              if (!plan) {
                s.state = 'falling';
                break;
              }
              plan.elapsed += dt;
              const t = Math.min(1, plan.elapsed / plan.duration);
              // 实时更新目标元素坐标（防止跳跃途中用户轻微滚动）
              let destY = plan.targetY;
              if (plan.targetEl && document.body.contains(plan.targetEl)) {
                const rect = plan.targetEl.getBoundingClientRect();
                destY = rect.top + 3;
              }
              const arcHeight = Math.min(150, 55 + Math.abs(destY - plan.startY) * 0.35);
              s.x = plan.startX + (plan.targetX - plan.startX) * t;
              s.y =
                plan.startY +
                (destY - plan.startY) * t -
                4 * arcHeight * t * (1 - t);

              if (t >= 1) {
                if (plan.targetEl && document.body.contains(plan.targetEl)) {
                  const rect = plan.targetEl.getBoundingClientRect();
                  s.attachedEl = plan.targetEl;
                  s.y = rect.top + 3;
                  s.attachedRatio = Math.max(
                    0.1,
                    Math.min(0.9, (s.x - rect.left) / Math.max(1, rect.width))
                  );
                } else {
                  s.attachedEl = null;
                  s.y = Math.min(floorY, destY);
                }
                s.jumpPlan = null;
                s.state = 'idle';
                s.stateTimer = 2.0 + Math.random() * 2.5;
              }
              break;
            }

            case 'falling': {
              const prevY = s.y;
              s.vy += GRAVITY * dt;
              s.x = Math.max(26, Math.min(vw - 26, s.x + s.vx * dt));
              s.y += s.vy * dt;

              // 下落途中检测是否踩上任何可见 DOM 卡片跳台！
              if (s.vy > 0) {
                for (const p of platforms) {
                  if (
                    s.x >= p.left + 16 &&
                    s.x <= p.right - 16 &&
                    prevY <= p.top + 10 &&
                    s.y >= p.top
                  ) {
                    const rect = p.element.getBoundingClientRect();
                    s.attachedEl = p.element;
                    s.y = rect.top + 3;
                    s.attachedRatio = Math.max(
                      0.08,
                      Math.min(0.92, (s.x - rect.left) / Math.max(1, rect.width))
                    );
                    s.vx = 0;
                    s.vy = 0;
                    s.state = 'idle';
                    s.stateTimer = 1.6 + Math.random() * 2;
                    break;
                  }
                }
              }

              if (s.state === 'falling' && s.y >= floorY) {
                s.y = floorY;
                s.vx = 0;
                s.vy = 0;
                s.attachedEl = null;
                s.state = 'idle';
                s.stateTimer = 1.5 + Math.random() * 2;
              }
              break;
            }

            case 'wall_climbing': {
              s.y -= 88 * dt;
              s.stateTimer -= dt;
              if (s.y <= s.wallTargetY || s.stateTimer <= 0) {
                // 爬墙到顶后，优先尝试跳向附近的网页卡片跳台！
                const nearbyCard = platforms.find(
                  (p) =>
                    Math.abs(p.top - s.y) < 180 &&
                    (s.wallSide === 'left' ? p.left < 380 : p.right > vw - 380)
                );
                if (nearbyCard) {
                  const tx =
                    s.wallSide === 'left'
                      ? nearbyCard.left + Math.min(75, nearbyCard.width * 0.35)
                      : nearbyCard.right - Math.min(75, nearbyCard.width * 0.35);
                  startJumpTo(tx, nearbyCard.top + 3, nearbyCard.element);
                } else {
                  s.vx = s.wallSide === 'left' ? 140 : -140;
                  s.vy = -120;
                  s.wallSide = null;
                  s.state = 'falling';
                }
              }
              break;
            }

            case 'walking': {
              const dx = s.walkTargetX - s.x;
              if (Math.abs(dx) < 10) {
                // 如果走到了左右屏幕边缘，且达到小米/大米阶段，有概率直接顺着屏幕侧壁往上爬！
                const canClimbWall = cfg.stage !== 'mini' && cfg.energy > 25;
                if (
                  canClimbWall &&
                  !s.attachedEl &&
                  (s.x <= 42 || s.x >= vw - 42) &&
                  Math.random() < 0.65
                ) {
                  s.wallSide = s.x <= 42 ? 'left' : 'right';
                  s.x = s.wallSide === 'left' ? 24 : vw - 24;
                  s.facing = s.wallSide === 'left' ? 1 : -1;
                  s.wallTargetY = Math.max(120, vh * (0.22 + Math.random() * 0.35));
                  s.state = 'wall_climbing';
                  s.stateTimer = 4.5;
                } else {
                  s.state = 'idle';
                  s.stateTimer = 1.8 + Math.random() * 2.6;
                }
              } else {
                s.facing = dx > 0 ? 1 : -1;
                s.x += Math.sign(dx) * 115 * dt;
                if (s.attachedEl) {
                  const rect = s.attachedEl.getBoundingClientRect();
                  if (s.x < rect.left + 22 || s.x > rect.right - 22) {
                    s.state = 'idle';
                    s.stateTimer = 1.5;
                  } else {
                    s.attachedRatio = (s.x - rect.left) / rect.width;
                  }
                }
              }
              break;
            }

            case 'playing_toy': {
              if (cfg.activeTool !== 'laser' && !s.yarnBall) {
                s.state = 'idle';
                s.stateTimer = 1.2;
              }
              break;
            }

            case 'idle':
            default: {
              s.stateTimer -= dt;
              if (s.stateTimer <= 0) {
                const roll = Math.random();
                const maxJumpUp =
                  cfg.stage === 'mini' ? 230 : cfg.stage === 'xiao' ? 370 : 500;

                // 分别筛选可向上跳的跳台与可向下跳的跳台（向下不设高度上限，保证随时能下来）
                const upperPlatforms = platforms.filter((p) => {
                  if (p.element === s.attachedEl) return false;
                  const midX = (p.left + p.right) / 2;
                  const distX = Math.abs(midX - s.x);
                  const climbUp = s.y - p.top; // > 0 表示在当前位置上方
                  return distX < 440 && climbUp > 24 && climbUp < maxJumpUp;
                });

                const lowerPlatforms = platforms.filter((p) => {
                  if (p.element === s.attachedEl) return false;
                  const midX = (p.left + p.right) / 2;
                  const distX = Math.abs(midX - s.x);
                  const dropDown = p.top - s.y; // > 0 表示在当前位置下方
                  return distX < 480 && dropDown > 24;
                });

                const jumpToPlatform = (chosen: PerchPlatform) => {
                  const margin = Math.min(48, chosen.width * 0.25);
                  const tx =
                    chosen.left +
                    margin +
                    Math.random() * Math.max(10, chosen.width - margin * 2);
                  startJumpTo(tx, chosen.top + 3, chosen.element);
                };

                // 当角色正站在高处卡片上时，优先均衡地往下跳（跳到低卡片或跳回地面），防止一直卡在顶上
                if (s.attachedEl && roll < 0.42) {
                  if (lowerPlatforms.length > 0 && Math.random() < 0.6) {
                    const chosen =
                      lowerPlatforms[Math.floor(Math.random() * lowerPlatforms.length)];
                    jumpToPlatform(chosen);
                  } else {
                    const tx = Math.max(
                      80,
                      Math.min(vw - 80, s.x + (Math.random() - 0.5) * 280)
                    );
                    startJumpTo(tx, floorY, null);
                  }
                } else if (roll < 0.62 && upperPlatforms.length > 0 && cfg.energy > 18) {
                  const chosen =
                    upperPlatforms[Math.floor(Math.random() * upperPlatforms.length)];
                  jumpToPlatform(chosen);
                } else if (roll < 0.88) {
                  // 在当前平台或地面散步（小米/大米阶段有概率故意走到墙根去爬墙）
                  if (s.attachedEl) {
                    const rect = s.attachedEl.getBoundingClientRect();
                    s.walkTargetX =
                      rect.left + 32 + Math.random() * Math.max(16, rect.width - 64);
                  } else if (cfg.stage !== 'mini' && Math.random() < 0.35) {
                    s.walkTargetX = Math.random() < 0.5 ? 34 : vw - 34;
                  } else {
                    s.walkTargetX = 60 + Math.random() * Math.max(100, vw - 120);
                  }
                  s.state = 'walking';
                } else {
                  s.state = 'grooming';
                  s.stateTimer = 1.8;
                }
              }
              break;
            }
          }
        }
      }

      // 7. 计算眼神平滑追踪偏移
      const headCenterX = s.x;
      const headCenterY = s.y - 54;
      const angle = Math.atan2(s.mouseY - headCenterY, s.mouseX - headCenterX);
      const dist = Math.min(1, Math.hypot(s.mouseX - headCenterX, s.mouseY - headCenterY) / 140);
      const pupilOffset = {
        x: Math.cos(angle) * 2.4 * dist,
        y: Math.sin(angle) * 2.1 * dist,
      };

      setSnapshot({
        x: s.x,
        y: s.y,
        state: s.state,
        facing: s.facing,
        wallSide: s.wallSide,
        tiltDeg: s.tiltDeg,
        pupilOffset,
        isBlinking: s.isBlinking,
        animPhase: s.animPhase,
        foods: [...s.foods],
        yarnBall: s.yarnBall ? { ...s.yarnBall } : null,
        particles: [...s.particles],
        laserPos:
          cfg.activeTool === 'laser' ? { x: s.mouseX, y: s.mouseY } : null,
      });

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [adopted, platformsRef, spawnParticle]);

  return {
    snapshot,
    dropFood,
    throwYarnBall,
    beginDrag,
    updateDrag,
    endDrag,
    handleBodyPointerMove,
    resetBodyHover,
    triggerAdoptPop,
    spawnParticle,
  };
}
