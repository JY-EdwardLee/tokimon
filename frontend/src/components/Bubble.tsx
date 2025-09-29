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
      <View style={styles.bubbleWrapper}>
        <View style={[styles.bubble, { backgroundColor: color }]}> 
          <Text style={styles.text}>{text}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  bubbleWrapper: {
    maxWidth: '80%',
  },
  bubble: {
    maxWidth: '100%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  text: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Poppins_700SemiBold',
  },
});