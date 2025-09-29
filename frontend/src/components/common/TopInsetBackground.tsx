import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type TopInsetBackgroundProps = {
  backgroundColor?: string;
};

export function TopInsetBackground({ backgroundColor = '#FFFFFF' }: TopInsetBackgroundProps) {
  const insets = useSafeAreaInsets();
  // 상단 인셋 높이만큼만 배경색을 채워 상태바 뒤 배경색을 시각적으로 적용
  if (!insets?.top) return null;
  return <View style={{ height: insets.top, backgroundColor }} />;
}
