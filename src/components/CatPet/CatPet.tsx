import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './CatPet.css';
import {
  getExpForNextLevel,
  getGrowthStage,
  getStageLabel,
  IDLE_SPEECH_POOL,
  OUTFIT_MAP,
  resolvePetProgress,
  type PetProgressState,
} from './constants';
import { useCatPhysics } from './engine/useCatPhysics';
import { usePerchScanner } from './engine/usePerchScanner';
import { CatSvg } from './render/CatSvg';
import {
  DeliveryBoxSvg,
  FoodPropSvg,
  LitterBoxSvg,
  ParticleView,
  YarnBallSvg,
} from './render/WorldPropsSvg';
import {
  clearCatSaveData,
  loadCatSaveData,
  saveCatData,
} from './storage';
import { CAT_DEBUG_EVENT } from './debug';
import {
  ActiveToolMode,
  CatDebugAction,
  CatSaveData,
  OutfitThemeId,
} from './types';
import { AdoptionModal } from './ui/AdoptionModal';
import { RadialMenu } from './ui/RadialMenu';

export interface CatPetProps {
  /** 来自工作台「完成任务」获得的累计成长值 */
  growthPoints: number;
}

export const CatPet: React.FC<CatPetProps> = ({ growthPoints }) => {
  const [saveData, setSaveData] = useState<CatSaveData>(() => loadCatSaveData().data);
  const [previewLevel, setPreviewLevel] = useState<number | null>(null);
  const [adoptModalOpen, setAdoptModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<ActiveToolMode>('none');
  const [speechText, setSpeechText] = useState<string | null>(null);

  const speechTimerRef = useRef<number>(0);
  const prevGrowthRef = useRef<number>(growthPoints);
  const pointerDownRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, moved: false });

  const say = useCallback((text: string, durationMs = 3600) => {
    setSpeechText(text);
    if (speechTimerRef.current) {
      window.clearTimeout(speechTimerRef.current);
    }
    speechTimerRef.current = window.setTimeout(() => {
      setSpeechText(null);
    }, durationMs);
  }, []);

  useEffect(() => {
    const loaded = loadCatSaveData();
    if (loaded.data.adopted && loaded.reunionHours >= 4) {
      say(`你终于来啦！${loaded.data.name}等你好久了哟~ 🍙`, 4800);
    }
  }, [say]);

  // 成长值完全由外部完成任务的 growthPoints 决定（若启用了调试等级预览则优先展示预览形态）
  const progress: PetProgressState = useMemo(() => {
    const real = resolvePetProgress(growthPoints);
    if (previewLevel !== null) {
      return {
        totalGrowth: real.totalGrowth,
        level: previewLevel,
        stage: getGrowthStage(previewLevel),
        levelProgressExp: 0,
        nextLevelNeed: getExpForNextLevel(previewLevel),
        nextStageTarget: real.nextStageTarget,
      };
    }
    return real;
  }, [growthPoints, previewLevel]);

  useEffect(() => {
    saveCatData({
      ...saveData,
      level: progress.level,
      exp: progress.levelProgressExp,
    });
  }, [saveData, progress.level, progress.levelProgressExp]);

  // 日常互动仅奖励小饭团 (fishCoins) 与状态值，不再增加额外经验，成长值统一由完成任务提供
  const grantCareRewards = useCallback(
    (coinDelta: number, statDelta?: Partial<CatSaveData['stats']>) => {
      setSaveData((prev) => ({
        ...prev,
        fishCoins: Math.max(0, prev.fishCoins + coinDelta),
        stats: {
          hunger: Math.max(
            0,
            Math.min(100, prev.stats.hunger + (statDelta?.hunger ?? 0))
          ),
          mood: Math.max(
            0,
            Math.min(100, prev.stats.mood + (statDelta?.mood ?? 0))
          ),
          cleanliness: Math.max(
            0,
            Math.min(100, prev.stats.cleanliness + (statDelta?.cleanliness ?? 0))
          ),
          energy: Math.max(
            0,
            Math.min(100, prev.stats.energy + (statDelta?.energy ?? 0))
          ),
        },
      }));
    },
    []
  );

  const platformsRef = usePerchScanner(saveData.adopted && !saveData.sleepMode);

  const handleEatFood = useCallback(
    (kind: 'kibble' | 'fish') => {
      if (kind === 'fish') {
        grantCareRewards(0, { hunger: 32, mood: 18, energy: 8 });
        say('哇！黄金蛋包饭超美味，陪你继续干活呀~ 🍛✨');
      } else {
        grantCareRewards(0, { hunger: 20, mood: 8, energy: 5 });
        say('香喷喷的白米饭！吃饱饱开心啦 🍚');
      }
      if (Math.random() < 0.35) {
        window.setTimeout(() => {
          setSaveData((p) => (p.adopted ? { ...p, needsLitterClean: true } : p));
        }, 9000);
      }
    },
    [grantCareRewards, say]
  );

  const lastPetRewardRef = useRef(0);
  const handlePetSuccess = useCallback(() => {
    const now = Date.now();
    if (now - lastPetRewardRef.current < 1800) return;
    lastPetRewardRef.current = now;
    grantCareRewards(1, { mood: 8 });
    say('嘿嘿~ 摸摸头好开心呀 💕', 2400);
  }, [grantCareRewards, say]);

  const handleBrushComplete = useCallback(() => {
    grantCareRewards(5, { cleanliness: 24, mood: 10 });
    say('面粉拍干净啦！顺手捏出一个小饭团 +5🍙');
  }, [grantCareRewards, say]);

  const handlePlayToyTick = useCallback(() => {
    grantCareRewards(2, { mood: 10, energy: -5 });
  }, [grantCareRewards]);

  const {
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
  } = useCatPhysics({
    adopted: saveData.adopted,
    stage: progress.stage,
    sleepMode: saveData.sleepMode,
    energy: saveData.stats.energy,
    activeTool,
    coatBaseColor: (OUTFIT_MAP[saveData.coat] ?? OUTFIT_MAP.denim).particleColor,
    platformsRef,
    onEatFood: handleEatFood,
    onPetSuccess: handlePetSuccess,
    onBrushComplete: handleBrushComplete,
    onPlayToyTick: handlePlayToyTick,
  });

  // 监听工作台「完成任务」带来的成长值增长并即时庆祝/进化
  useEffect(() => {
    const prevPoints = prevGrowthRef.current;
    if (growthPoints === prevPoints) return;
    prevGrowthRef.current = growthPoints;
    setPreviewLevel(null);

    const delta = growthPoints - prevPoints;
    if (delta <= 0 || !saveData.adopted) return;

    const prevProg = resolvePetProgress(prevPoints);
    const nextProg = resolvePetProgress(growthPoints);

    grantCareRewards(2, { mood: 8 });
    spawnParticle('sparkle', snapshot.x, snapshot.y - 60);
    spawnParticle('heart', snapshot.x + 18, snapshot.y - 72);

    if (nextProg.stage !== prevProg.stage) {
      if (nextProg.stage === 'xiao') {
        say(
          `完成任务成长值 +${delta}！进阶成「小米」拿到大木勺，还学会爬侧壁啦~ 🥄`,
          4800
        );
      } else if (nextProg.stage === 'da') {
        say(
          `完成任务成长值 +${delta}！成功进化为蓬松卷发主厨「大米」啦 ✨`,
          4800
        );
      }
    } else if (nextProg.level > prevProg.level) {
      say(
        `完成任务成长值 +${delta}！升到 Lv.${nextProg.level} 啦（奖励 +2🍙）🎉`,
        3800
      );
    } else {
      say(`好棒！完成任务获得 +${delta} 成长值（顺手奖励 +2🍙）✨`, 3200);
    }
  }, [
    growthPoints,
    saveData.adopted,
    grantCareRewards,
    say,
    spawnParticle,
    snapshot.x,
    snapshot.y,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveTool('none');
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!saveData.adopted) return;

    const timer = window.setInterval(() => {
      setSaveData((prev) => {
        const nextHunger = Math.max(15, prev.stats.hunger - 1);
        const nextClean = Math.max(30, prev.stats.cleanliness - 1);
        const nextEnergy = prev.sleepMode
          ? Math.min(100, prev.stats.energy + 8)
          : Math.min(100, prev.stats.energy + 2);

        return {
          ...prev,
          needsLitterClean: prev.needsLitterClean || nextClean < 55,
          stats: {
            ...prev.stats,
            hunger: nextHunger,
            cleanliness: nextClean,
            energy: nextEnergy,
          },
        };
      });

      if (!saveData.sleepMode && Math.random() < 0.3) {
        const hour = new Date().getHours();
        if (saveData.stats.hunger < 38) {
          const pool = IDLE_SPEECH_POOL.hungry;
          say(pool[Math.floor(Math.random() * pool.length)]);
        } else if (saveData.needsLitterClean) {
          const pool = IDLE_SPEECH_POOL.dirty;
          say(pool[Math.floor(Math.random() * pool.length)]);
        } else if (hour >= 23 || hour < 5) {
          const pool = IDLE_SPEECH_POOL.night;
          say(pool[Math.floor(Math.random() * pool.length)]);
        } else if (hour >= 6 && hour <= 9) {
          const pool = IDLE_SPEECH_POOL.morning;
          say(pool[Math.floor(Math.random() * pool.length)]);
        } else {
          const pool = IDLE_SPEECH_POOL.happy;
          say(pool[Math.floor(Math.random() * pool.length)]);
        }
      }
    }, 30000);

    return () => window.clearInterval(timer);
  }, [
    saveData.adopted,
    saveData.sleepMode,
    saveData.stats.hunger,
    saveData.needsLitterClean,
    say,
  ]);

  useEffect(() => {
    const onDebug = (ev: Event) => {
      const action = (ev as CustomEvent<CatDebugAction>).detail;
      if (!action) return;

      switch (action.type) {
        case 'set_level': {
          const nextStage = getGrowthStage(action.level);
          setPreviewLevel(action.level);
          setSaveData((prev) => ({
            ...prev,
            adopted: true,
            sleepMode: false,
          }));
          say(
            `预览 Lv.${action.level}「${getStageLabel(nextStage)}」形态（完成任务后恢复真实成长等级）✨`
          );
          break;
        }
        case 'add_coins':
          setSaveData((prev) => ({
            ...prev,
            fishCoins: prev.fishCoins + action.amount,
          }));
          say(`收到 +${action.amount} 个小饭团补给！🍙`);
          break;
        case 'spawn_litter':
          setSaveData((prev) => ({ ...prev, adopted: true, needsLitterClean: true }));
          say('右下角的小煎锅用完还没刷呢，点一下帮帮忙吧~ 🍳');
          break;
        case 'reset_adoption':
          setMenuOpen(false);
          setActiveTool('none');
          setPreviewLevel(null);
          setSaveData(clearCatSaveData());
          break;
        case 'say':
          if (saveData.adopted) {
            say(action.text);
          } else {
            say('先点击右下角摇晃的纸箱拆出 mini米 吧~ 📦');
          }
          break;
        case 'drop_treat':
          if (saveData.adopted) {
            dropFood('fish');
            say('哇！天降黄金蛋包饭！冲呀~ 🍛');
          }
          break;
      }
    };

    window.addEventListener(CAT_DEBUG_EVENT, onDebug);
    return () => window.removeEventListener(CAT_DEBUG_EVENT, onDebug);
  }, [dropFood, saveData.adopted, say]);

  const handleConfirmAdopt = (coat: OutfitThemeId, name: string) => {
    setAdoptModalOpen(false);
    setSaveData((prev) => ({
      ...prev,
      adopted: true,
      coat,
      name,
      adoptedAt: Date.now(),
      lastUpdatedAt: Date.now(),
    }));
    window.setTimeout(() => {
      triggerAdoptPop();
      say(`哈喽！我是「${name}」，完成任务就能带我一起成长升级啦！👨‍🍳`, 4600);
    }, 60);
  };

  const onActorPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerDownRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
  };

  const onActorPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pd = pointerDownRef.current;
    if (pd.active) {
      const dist = Math.hypot(e.clientX - pd.startX, e.clientY - pd.startY);
      if (!pd.moved && dist > 6) {
        pd.moved = true;
        setMenuOpen(false);
        if (saveData.sleepMode) {
          setSaveData((prev) => ({ ...prev, sleepMode: false }));
        }
        beginDrag(e.clientX, e.clientY);
      }
      if (pd.moved) {
        updateDrag(e.clientX, e.clientY);
      }
    } else {
      handleBodyPointerMove(e.clientX, e.clientY);
    }
  };

  const onActorPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const pd = pointerDownRef.current;
    if (!pd.active) return;
    pd.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (pd.moved) {
      endDrag();
    } else {
      if (saveData.sleepMode) {
        setSaveData((prev) => ({ ...prev, sleepMode: false }));
        say('哈欠~ 睡饱伸个大懒腰，继续陪你推进任务啦！☀️');
      } else if (activeTool !== 'none') {
        setActiveTool('none');
      } else {
        setMenuOpen((o) => !o);
      }
    }
  };

  const handleFeedRequest = (kind: 'kibble' | 'fish') => {
    if (kind === 'fish') {
      if (saveData.fishCoins < 5) return;
      setSaveData((prev) => ({ ...prev, fishCoins: prev.fishCoins - 5 }));
    }
    dropFood(kind);
  };

  const handleCleanLitter = () => {
    setSaveData((prev) => ({
      ...prev,
      needsLitterClean: false,
      fishCoins: prev.fishCoins + 4,
      stats: {
        ...prev.stats,
        cleanliness: Math.min(100, prev.stats.cleanliness + 35),
        mood: Math.min(100, prev.stats.mood + 8),
      },
    }));
    spawnParticle('sparkle', window.innerWidth - 60, window.innerHeight - 36);
    say('小煎锅洗得亮晶晶啦！获得 +4🍙 ✨');
  };

  if (typeof document === 'undefined') return null;

  const vw = window.innerWidth;
  const clampedBubbleX = Math.max(120, Math.min(vw - 120, snapshot.x));
  const clampedBubbleY = Math.max(58, snapshot.y - 118);

  return createPortal(
    <div className="cat-pet-root-layer" data-cat-ignore>
      {!saveData.adopted ? (
        <>
          <div
            className="cat-pet-delivery-box"
            onClick={() => setAdoptModalOpen(true)}
            title="点击拆开小厨神快递纸箱"
          >
            <div className="cat-pet-box-hint">
              {speechText || '📦 里面是 mini米！点我拆箱陪伴'}
            </div>
            <DeliveryBoxSvg />
          </div>

          {adoptModalOpen && (
            <AdoptionModal
              onConfirm={handleConfirmAdopt}
              onClose={() => setAdoptModalOpen(false)}
            />
          )}
        </>
      ) : (
        <>
          {activeTool !== 'none' && (
            <div className="cat-pet-tool-banner">
              <span>
                {activeTool === 'laser'
                  ? '🔴 追逐小红点中：移动鼠标引导小伙伴飞扑卡片'
                  : '✨ 拍粉护理中：在角色身上左右滑动拍净面粉兑换小饭团'}
              </span>
              <button type="button" onClick={() => setActiveTool('none')}>
                收起 (Esc)
              </button>
            </div>
          )}

          {snapshot.foods.map((food) => (
            <div
              key={food.id}
              className="cat-pet-world-prop"
              style={{ left: food.x, top: food.y }}
            >
              <FoodPropSvg kind={food.kind} />
            </div>
          ))}

          {snapshot.yarnBall && (
            <div
              className="cat-pet-world-prop"
              style={{ left: snapshot.yarnBall.x, top: snapshot.yarnBall.y }}
            >
              <YarnBallSvg rotation={snapshot.yarnBall.rotation} />
            </div>
          )}

          {saveData.needsLitterClean && !saveData.sleepMode && (
            <div
              className="cat-pet-litter-box"
              onClick={handleCleanLitter}
              title="点击刷洗小煎锅赚取小饭团"
            >
              <div className="cat-pet-litter-tip">🧹 点我刷锅 +4🍙</div>
              <LitterBoxSvg />
            </div>
          )}

          <div
            className={[
              'cat-pet-actor',
              snapshot.state === 'dragged' ? 'dragging' : '',
              activeTool === 'brush' ? 'brush-cursor' : '',
              saveData.sleepMode ? 'sleeping' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            style={{ left: snapshot.x, top: snapshot.y }}
            onPointerDown={onActorPointerDown}
            onPointerMove={onActorPointerMove}
            onPointerUp={onActorPointerUp}
            onPointerLeave={resetBodyHover}
          >
            <CatSvg
              coat={saveData.coat}
              stage={progress.stage}
              state={snapshot.state}
              facing={snapshot.facing}
              wallSide={snapshot.wallSide}
              tiltDeg={snapshot.tiltDeg}
              pupilOffset={snapshot.pupilOffset}
              isBlinking={snapshot.isBlinking}
              isHungry={saveData.stats.hunger < 38}
              animPhase={snapshot.animPhase}
            />
          </div>

          {snapshot.particles.map((p) => (
            <div
              key={p.id}
              className="cat-pet-particle"
              style={{ left: p.x, top: p.y }}
            >
              <ParticleView particle={p} />
            </div>
          ))}

          {snapshot.laserPos && (
            <div
              className="cat-pet-laser-dot"
              style={{ left: snapshot.laserPos.x, top: snapshot.laserPos.y }}
            />
          )}

          {speechText && !menuOpen && (
            <div
              className="cat-pet-speech"
              style={{ left: clampedBubbleX, top: clampedBubbleY }}
            >
              {speechText}
            </div>
          )}

          {menuOpen && (
            <RadialMenu
              anchorX={snapshot.x}
              anchorY={snapshot.y - 54}
              saveData={saveData}
              progress={progress}
              activeTool={activeTool}
              onFeed={handleFeedRequest}
              onSelectLaser={() => setActiveTool('laser')}
              onThrowYarn={throwYarnBall}
              onSelectBrush={() => setActiveTool('brush')}
              onToggleSleep={() => {
                setSaveData((prev) => ({ ...prev, sleepMode: true }));
                say('我去右下角乖乖打个盹啦，点我就能唤醒 zzZ');
              }}
              onClose={() => setMenuOpen(false)}
            />
          )}
        </>
      )}
    </div>,
    document.body
  );
};
