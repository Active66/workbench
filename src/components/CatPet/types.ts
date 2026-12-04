export type OutfitThemeId = 'denim' | 'strawberry' | 'matcha' | 'caramel';

export type GrowthStage = 'mini' | 'xiao' | 'da';

export type AccessorySlot = 'neck' | 'face' | 'head';

export type NeckAccessoryId = 'bell_collar' | 'bowtie' | 'scarf';
export type FaceAccessoryId = 'round_glasses' | 'sunglasses';
export type HeadAccessoryId = 'flower_pin' | 'crown' | 'witch_hat';
export type AccessoryId = NeckAccessoryId | FaceAccessoryId | HeadAccessoryId;

export interface EquippedAccessories {
  neck?: NeckAccessoryId;
  face?: FaceAccessoryId;
  head?: HeadAccessoryId;
}

export interface AccessoryDefinition {
  id: AccessoryId;
  slot: AccessorySlot;
  name: string;
  price: number;
  desc: string;
}

export interface PetStats {
  hunger: number;      // 0 - 100
  mood: number;        // 0 - 100
  cleanliness: number; // 0 - 100
  energy: number;      // 0 - 100
}

export interface CatSaveData {
  version: 2;
  adopted: boolean;
  name: string;
  coat: OutfitThemeId;
  level: number;
  exp: number;
  fishCoins: number; // 美食币（小饭团 🍙）
  stats: PetStats;
  unlockedItems: AccessoryId[];
  equipped: EquippedAccessories;
  sleepMode: boolean;
  needsLitterClean: boolean; // 待清洗小汤锅
  adoptedAt: number;
  lastUpdatedAt: number;
}

export type CatBehaviorState =
  | 'idle'
  | 'walking'
  | 'pre_jump'
  | 'jumping'
  | 'falling'
  | 'wall_climbing'
  | 'seeking_target'
  | 'eating'
  | 'playing_toy'
  | 'grooming'
  | 'petted'
  | 'dragged'
  | 'sleeping';

export type ActiveToolMode = 'none' | 'laser' | 'brush';

export interface PerchPlatform {
  id: string;
  element: HTMLElement;
  left: number;
  right: number;
  top: number;
  width: number;
}

export interface WorldFoodEntity {
  id: string;
  kind: 'kibble' | 'fish'; // kibble = 白米饭, fish = 黄金蛋包饭
  x: number;
  y: number;
  vy: number;
  landed: boolean;
  attachedElement?: HTMLElement | null;
  offsetRatio?: number;
}

export interface YarnBallEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  createdAt: number;
}

export interface FloatingParticle {
  id: number;
  kind: 'heart' | 'fur' | 'sparkle' | 'fish' | 'zzz';
  x: number;
  y: number;
  vx: number;
  vy: number;
  color?: string;
  createdAt: number;
}

export type CatDebugAction =
  | { type: 'set_level'; level: number }
  | { type: 'add_coins'; amount: number }
  | { type: 'spawn_litter' }
  | { type: 'reset_adoption' }
  | { type: 'say'; text: string }
  | { type: 'drop_treat' };
