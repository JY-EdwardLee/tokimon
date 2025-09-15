import React from 'react';
import { Pressable, Text, StyleSheet, ViewStyle } from 'react-native';

export type ExitButtonProps = {
  onPress?: () => void;
  label?: string;
  style?: ViewStyle;
};

export const ExitButton: React.FC<ExitButtonProps> = ({ onPress, label = '나가기', style }) => {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.button, style]}> 
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    right: 14,
    top: 14,
    backgroundColor: '#E11D48',
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  text: {
    color: 'white',
    fontWeight: '900',
    fontSize: 13,
  },
});