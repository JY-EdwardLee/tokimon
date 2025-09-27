import { ImageSourcePropType } from 'react-native';

export type MonsterImageInput = {
  type?: number;
  level?: number;
  imageUrl?: string | null;
  image_key?: 'egg' | undefined;
};

// 정적 require를 위한 타입 × 레벨 전체 매핑 (기존 PNG 자산 사용)
const typeLevelToImage: Record<number, Record<number, ImageSourcePropType>> = {
  1: {
    0: require('../../assets/monster/egg.png'),
    1: require('../../assets/monster/red_level_1.png'),
    2: require('../../assets/monster/red_level_2.png'),
    3: require('../../assets/monster/red_level_3.png'),
  },
  2: {
    0: require('../../assets/monster/egg.png'),
    1: require('../../assets/monster/yellow_level_1.png'),
    2: require('../../assets/monster/yellow_level_2.png'),
    3: require('../../assets/monster/yellow_level_3.png'),
  },
  3: {
    0: require('../../assets/monster/egg.png'),
    1: require('../../assets/monster/blue_level_1.png'),
    2: require('../../assets/monster/blue_level_2.png'),
    3: require('../../assets/monster/blue_level_3.png'),
  },
  4: {
    0: require('../../assets/monster/egg.png'),
    1: require('../../assets/monster/gray_level_1.png'),
    2: require('../../assets/monster/gray_level_2.png'),
    3: require('../../assets/monster/gray_level_3.png'),
  },
  5: {
    0: require('../../assets/monster/egg.png'),
    1: require('../../assets/monster/green_level_1.png'),
    2: require('../../assets/monster/green_level_2.png'),
    3: require('../../assets/monster/green_level_3.png'),
  },
};

const eggImage = require('../../assets/monster/egg.png');
const fallbackImage = require('../../assets/monster/gray_level_3.png');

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

