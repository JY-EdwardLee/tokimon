import React from 'react';
import { StyleSheet, View, ViewProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../theme/colors';

export const ScreenContainer: React.FC<ViewProps> = ({ children, style, ...rest }) => {
  return (
    <LinearGradient
      colors={[colors.backgroundStart, colors.backgroundEnd]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={styles.flex}
    >
      <View style={[styles.content, style]} {...rest}>
        {children}
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 64,
  },
});
