import React from 'react';

// 배경색 상수 정의
export const BackgroundColors = {
  // MonsterHomeScreen - ScreenContainer의 실제 배경색과 일치
  monsterHome: {
    type: 'gradient' as const,
    colors: ['#1c0f2e', '#0c0b14'] as const, // colors.backgroundStart, colors.backgroundEnd와 동일
  },

  // monsterHome: {
  //   type: 'gradient' as const,
  //   colors: ['#F8FAFC', '#F1F5F9', '#E2E8F0'] as const, // ScreenContainer 기본값
  // },
  
  // CommunityHomeScreen - MainScreenContainer 기본값
  communityHome: {
    type: 'gradient' as const,
    colors: ['#F8FAFC', '#F1F5F9', '#E2E8F0'] as const, // MainScreenContainer 기본값
  },
  
  // FriendsScreen - 커스텀 그라데이션
  friends: {
    type: 'gradient' as const,
    colors: ['#E9EDF5', '#F6F6F5', '#DBE4F5'] as const,
  },
} as const;

// 타입 정의
export type BackgroundColorKey = keyof typeof BackgroundColors;
export type BackgroundColorConfig = typeof BackgroundColors[BackgroundColorKey];

// 배경색 가져오기 헬퍼 함수
export const getBackgroundColors = (key: BackgroundColorKey): readonly string[] => {
  return BackgroundColors[key].colors;
};