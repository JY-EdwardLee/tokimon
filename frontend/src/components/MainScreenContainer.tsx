// components/GradientBackground.tsx
import React, { ReactNode } from 'react';
import { StyleSheet, ColorValue } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

type GradientColors = readonly [ColorValue, ColorValue, ...ColorValue[]];

type Props = {
  children?: ReactNode;
  colors?: GradientColors; // 최소 2개 보장
};

const DEFAULT_COLORS = ['#E9EDF5', '#F6F6F5', '#DBE4F5'] as const; // 기본값도 const

export const MainScreenContainer: React.FC<Props> = ({
  children,
  colors = DEFAULT_COLORS,
}) => {
  return (
    <LinearGradient
      colors={colors}
      start={{ x: 1, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={styles.container}
    >
      {children}
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
});
