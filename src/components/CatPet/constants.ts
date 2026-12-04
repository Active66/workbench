import { AccessoryDefinition, GrowthStage, OutfitThemeId } from './types';

export interface OutfitThemeMeta {
  id: OutfitThemeId;
  name: string;
  tag: string;
  overallsColor: string;
  overallsShade: string;
  shoeColor: string;
  shirtColor: string;
  particleColor: string;
}

export const OUTFIT_THEMES: OutfitThemeMeta[] = [
  {
    id: 'denim',
    name: '经典牛仔蓝',
    tag: '原版小厨神背带裤 · 经典百搭',
    overallsColor: '#88a9ca',
    overallsShade: '#698bb0',
    shoeColor: '#c34e48',
    shirtColor: '#ffffff',
    particleColor: '#fffbeb',
  },
  {
    id: 'strawberry',
    name: '草莓奶昔粉',
    tag: '甜品师限定款 · 软萌甜心',
    overallsColor: '#f29eb6',
    overallsShade: '#dc7c99',
    shoeColor: '#e0577c',
    shirtColor: '#fff9fb',
    particleColor: '#ffe4e6',
  },
  {
    id: 'matcha',
    name: '抹茶森林绿',
    tag: '清新烘焙风 · 治愈系日常',
    overallsColor: '#7eb693',
    overallsShade: '#5d9673',
    shoeColor: '#c96f4a',
    shirtColor: '#fcfdf9',
    particleColor: '#ecfdf5',
  },
  {
    id: 'caramel',
    name: '焦糖曲奇黄',
    tag: '暖烘烘面包房 · 元气活力',
    overallsColor: '#e3a857',
    overallsShade: '#c68838',
    shoeColor: '#9c4221',
    shirtColor: '#fffdf7',
    particleColor: '#fef3c7',
  },
];

export const OUTFIT_MAP: Record<OutfitThemeId, OutfitThemeMeta> =
  OUTFIT_THEMES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<OutfitThemeId, OutfitThemeMeta>
  );

export const ACCESSORIES: AccessoryDefinition[] = [
  {
    id: 'bowtie',
    slot: 'neck',
    name: '小厨神领结',
    price: 15,
    desc: '打上红领结，仪式感拉满',
  },
  {
    id: 'bell_collar',
    slot: 'neck',
    name: '开饭小金铃',
    price: 20,
    desc: '摇一摇就知道开饭啦',
  },
  {
    id: 'scarf',
    slot: 'neck',
    name: '暖冬红围巾',
    price: 35,
    desc: '软糯针织，外出采风不着凉',
  },
  {
    id: 'flower_pin',
    slot: 'head',
    name: '樱花小徽章',
    price: 20,
    desc: '别在厨师帽上的春日小花',
  },
  {
    id: 'crown',
    slot: 'head',
    name: '迷你金皇冠',
    price: 60,
    desc: '米其林小厨王专属王冠',
  },
  {
    id: 'witch_hat',
    slot: 'head',
    name: '厨神金星徽章',
    price: 40,
    desc: '别在厨师帽上的闪亮星徽',
  },
  {
    id: 'round_glasses',
    slot: 'face',
    name: '学者圆眼镜',
    price: 30,
    desc: '陪你一起认真看食谱与文章',
  },
  {
    id: 'sunglasses',
    slot: 'face',
    name: '酷盖小墨镜',
    price: 45,
    desc: '墨镜一戴，大厨风范',
  },
];

export const RANDOM_PET_NAMES = [
  'mini米',
  '小饭团',
  '糯米糍',
  '奶黄包',
  '舒芙蕾',
  '可颂',
  '泡芙',
  '布丁',
  '年糕',
  '米宝',
];

export function getGrowthStage(level: number): GrowthStage {
  if (level <= 9) return 'mini';
  if (level <= 24) return 'xiao';
  return 'da';
}

export function getStageLabel(stage: GrowthStage): string {
  switch (stage) {
    case 'mini':
      return 'mini米';
    case 'xiao':
      return '小米';
    case 'da':
      return '大米';
  }
}

/**
 * 半年（180天）养成数值体系配置
 * 1. 基础任务完成成长值：5分钟微事 +10 / 常规顺手 +20 / 深度烧脑 +35
 * 2. 番茄钟真实专注加成：绑定任务每满 25 分钟 +10（每日上限 +20）
 * 3. 每日满格全清打卡奖：当日任务 ≥3 项且 100% 完成 +15（另赠 +3 🍙）
 * 4. 每日温和软上限：单日最多获取 160 点成长值，断签零惩罚不倒扣
 */
export const TASK_GROWTH_REWARD = {
  deep: 35,
  easy: 20,
  micro: 10,
} as const;

export const POMO_BONUS_INTERVAL_SECS = 25 * 60;
export const POMO_BONUS_POINTS = 10;
export const DAILY_POMO_BONUS_CAP = 20;
export const DAILY_ALL_CLEAR_BONUS = 15;
export const DAILY_ALL_CLEAR_MIN_TASKS = 3;
export const DAILY_GROWTH_SOFT_CAP = 160;

/**
 * 等级递进曲线：
 * - Lv.1 -> Lv.10（满月进化「小米」）：累计需 2,520 点
 * - Lv.1 -> Lv.25（半年毕业进化「大米」）：累计需 14,820 点
 * - Lv.25+（传奇大米荣誉星级）：每级固定 1,200 点
 */
export function getExpForNextLevel(level: number): number {
  if (level >= 25) return 1200;
  return 100 + 45 * (level - 1);
}

export interface PetProgressState {
  totalGrowth: number;
  level: number;
  stage: GrowthStage;
  levelProgressExp: number;
  nextLevelNeed: number;
  nextStageTarget: { label: string; targetLevel: number; remainPoints: number } | null;
}

export const STAGE_MILESTONE_POINTS = {
  xiao: 2520, // Lv.10
  da: 14820,  // Lv.25
} as const;

export function resolvePetProgress(totalGrowthPoints: number): PetProgressState {
  const safeTotal = Math.max(0, Math.floor(totalGrowthPoints));
  let level = 1;
  let remaining = safeTotal;

  while (remaining >= getExpForNextLevel(level)) {
    remaining -= getExpForNextLevel(level);
    level += 1;
  }

  const stage = getGrowthStage(level);
  const nextStageTarget =
    stage === 'mini'
      ? {
          label: '小米',
          targetLevel: 10,
          remainPoints: Math.max(0, STAGE_MILESTONE_POINTS.xiao - safeTotal),
        }
      : stage === 'xiao'
        ? {
            label: '大米',
            targetLevel: 25,
            remainPoints: Math.max(0, STAGE_MILESTONE_POINTS.da - safeTotal),
          }
        : null;

  return {
    totalGrowth: safeTotal,
    level,
    stage,
    levelProgressExp: remaining,
    nextLevelNeed: getExpForNextLevel(level),
    nextStageTarget,
  };
}

export const IDLE_SPEECH_POOL = {
  morning: ['早安！今天的元气早餐准备好了吗~ ☀️', '戴好厨师帽，陪你一起开启元气一天！'],
  night: ['已经很晚啦，别忘了早点休息哦 🌙', '哈欠…揉揉眼睛，好困呀 zzZ'],
  hungry: ['咕噜噜…肚子饿扁啦，想吃热乎乎的米饭 🍚', '盯——（眼巴巴看着你等开饭）'],
  dirty: ['刚刚颠勺沾了点面粉，帮我拍拍灰或刷刷锅吧~', '右下角的小汤锅在等我们收拾哟！'],
  happy: ['待在你的网页卡片上晃悠真舒服 ✨', '好奇怪的按钮，让我跳上去踩踩看！'],
  climbUnlock: ['嘿咻！成功进阶成「小米」，我不仅拿到大木勺，还能爬屏幕侧壁啦！🥄'],
};
