import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';

export type BubbleProps = {
  text: string;
  side?: 'left' | 'right';
  color?: string; // bubble background
  style?: ViewStyle;
};

export const Bubble: React.FC<BubbleProps> = ({ text, side = 'left', color = '#ffffff', style }) => {
  const isLeft = side === 'left';
  return (
    <View style={[styles.container, { alignItems: isLeft ? 'flex-start' : 'flex-end' }, style]}> 
      <View style={[styles.bubble, { backgroundColor: color }]}> 
        <Text style={styles.text}>{text}</Text>
      </View>
      <View style={[styles.tail, isLeft ? styles.tailLeft : styles.tailRight, { borderTopColor: color }]} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  text: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '700',
  },
  tail: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
  tailLeft: {
    marginLeft: 20,
    transform: [{ rotate: '-8deg' }],
  },
  tailRight: {
    alignSelf: 'flex-end',
    marginRight: 20,
    transform: [{ rotate: '8deg' }],
  },
});