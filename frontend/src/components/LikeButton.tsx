import React from 'react';
import { Pressable, StyleSheet, ViewStyle, Animated, Easing, View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type LikeButtonProps = {
  type: 'up' | 'down';
  onPress?: (delta: 10 | -10) => void;
  style?: ViewStyle;
};

export const LikeButton: React.FC<LikeButtonProps> = ({ type, onPress, style }) => {
  const isUp = type === 'up';

  // ephemeral feedback state
  const [visible, setVisible] = React.useState(false);
  const opacity = React.useRef(new Animated.Value(0)).current;
  const translate = React.useRef(new Animated.Value(8)).current;

  const triggerFeedback = () => {
    setVisible(true);
    opacity.setValue(0);
    translate.setValue(8);
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(translate, { toValue: 0, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start(() => {
      setTimeout(() => {
        Animated.parallel([
          Animated.timing(opacity, { toValue: 0, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
          Animated.timing(translate, { toValue: -6, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        ]).start(() => setVisible(false));
      }, 3000);
    });
  };

  const handlePress = () => {
    triggerFeedback();
    onPress?.(isUp ? 10 : -10);
  };

  return (
    <View style={[styles.wrap, style]}>
      {/* Floating feedback */}
      {visible && (
        <Animated.View pointerEvents="none" style={[styles.feedback, { opacity, transform: [{ translateY: translate }] }]}> 
          <Text style={[styles.feedbackText, isUp ? styles.feedbackUp : styles.feedbackDown]}>{isUp ? '+10%' : '-10%'}</Text>
        </Animated.View>
      )}

      <Pressable onPress={handlePress} style={[styles.button, isUp ? styles.active : styles.inactive]}
        accessibilityRole="button" accessibilityLabel={isUp ? '호감도 +10%' : '호감도 -10%'}>
        <Ionicons name={isUp ? 'heart' : 'heart-outline'} size={22} color={isUp ? '#ffffff' : '#6B7280'} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  active: {
    backgroundColor: '#EF4444',
    borderColor: '#EF4444',
  },
  inactive: {
    backgroundColor: '#E5E7EB',
    borderColor: 'rgba(0,0,0,0.08)',
  },
  feedback: {
    position: 'absolute',
    bottom: 56,
  },
  feedbackText: {
    fontSize: 14,
    fontWeight: '900',
  },
  feedbackUp: {
    color: '#EF4444',
  },
  feedbackDown: {
    color: '#6B7280',
  },
});