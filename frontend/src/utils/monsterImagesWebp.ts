import { ImageSourcePropType } from 'react-native';

export type MonsterImageInput = {
  type?: number;
  level?: number;
  imageUrl?: string | null;
  image_key?: 'egg' | undefined;
};

// 정적 require를 위한 타입 × 레벨 전체 매핑 (monster_webp 사용)
// 타입 매핑: 1:red, 2:yellow, 3:blue, 4:gray, 5:green
const typeLevelToImage: Record<number, Record<number, ImageSourcePropType>> = {
  1: {
    1: require('../../assets/monster_webp/red_1.webp'),
    2: require('../../assets/monster_webp/red_2.webp'),
    3: require('../../assets/monster_webp/red_3.webp'),
  },
  2: {
    1: require('../../assets/monster_webp/yellow_1.webp'),
    2: require('../../assets/monster_webp/yellow_2.webp'),
    3: require('../../assets/monster_webp/yellow_3.webp'),
  },
  3: {
    1: require('../../assets/monster_webp/blue_1.webp'),
    2: require('../../assets/monster_webp/blue_2.webp'),
    3: require('../../assets/monster_webp/blue_3.webp'),
  },
  4: {
    1: require('../../assets/monster_webp/gray_1.webp'),
    2: require('../../assets/monster_webp/gray_2.webp'),
    3: require('../../assets/monster_webp/gray_3.webp'),
  },
  5: {
    1: require('../../assets/monster_webp/green_1.webp'),
    2: require('../../assets/monster_webp/green_2.webp'),
    3: require('../../assets/monster_webp/green_3.webp'),
  },
};

// egg/fallback은 monster_webp 내에서 무난한 그레이 계열 사용
const eggImage = require('../../assets/monster_webp/gray_1.webp');
const fallbackImage = require('../../assets/monster_webp/gray_3.webp');

export function resolveMonsterImage(m: MonsterImageInput): ImageSourcePropType {
  // 우선 서버 이미지 URL이 있으면 사용
  if (m?.imageUrl) return { uri: m.imageUrl } as any;
  // 레벨 0 또는 명시적 egg 키
  if (m?.level === 0 || m?.image_key === 'egg') return eggImage;

  const type = m?.type;
  const rawLevel = typeof m?.level === 'number' ? m.level! : 1;
  const level = Math.max(1, Math.min(3, rawLevel)); // 1~3 보정

  if (!type || !typeLevelToImage[type]) return fallbackImage;
  return typeLevelToImage[type][level] ?? fallbackImage;
}

export function getMonsterAssetBy(type: number | undefined, level: number | undefined): ImageSourcePropType {
  // 레벨 0은 알 이미지로 처리
  if (level === 0) return eggImage;
  if (!type || level == null) return fallbackImage;
  const clamped = Math.max(1, Math.min(3, level));
  return typeLevelToImage[type]?.[clamped] ?? fallbackImage;
}
