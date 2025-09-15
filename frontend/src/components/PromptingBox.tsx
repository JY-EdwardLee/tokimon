import React from 'react';
import { Modal, View, Text, StyleSheet, Pressable, Animated, Easing, TextInput } from 'react-native';
import { colors } from '../theme/colors';
import { GradientButton } from './GradientButton';

export type PromptingBoxProps = {
  visible: boolean;
  onClose?: () => void;
  onSubmit?: (text: string) => void;
  onTimeout?: () => void;
  durationMs?: number; // default 15000
  maxLength?: number; // default 100
};

export const PromptingBox: React.FC<PromptingBoxProps> = ({
  visible,
  onClose,
  onSubmit,
  onTimeout,
  durationMs = 15000,
  maxLength = 100,
}) => {
  const [text, setText] = React.useState('');
  const widthAnim = React.useRef(new Animated.Value(1)).current; // 1 -> 0

  // Start/stop timer animation based on visibility
  React.useEffect(() => {
    let timeout: NodeJS.Timeout | undefined;
    widthAnim.stopAnimation();
    if (visible) {
      widthAnim.setValue(1);
      Animated.timing(widthAnim, {
        toValue: 0,
        duration: durationMs,
        easing: Easing.linear,
        useNativeDriver: false, // we are animating width percentage
      }).start(({ finished }) => {
        if (finished) {
          onTimeout?.();
          onClose?.();
        }
      });
      timeout = setTimeout(() => {
        // safety timeout in case animation is interrupted
        onTimeout?.();
        onClose?.();
      }, durationMs + 50);
    }
    return () => {
      if (timeout) clearTimeout(timeout);
      widthAnim.stopAnimation();
    };
  }, [visible, durationMs]);

  const progressWidth = widthAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  const handleSubmit = () => {
    onSubmit?.(text.trim());
    onClose?.();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.headerRow}>
            <Text style={styles.title}>조언 타임</Text>
            <Pressable hitSlop={10} onPress={onClose} accessibilityLabel="닫기">
              <Text style={{ fontSize: 20 }}>✕</Text>
            </Pressable>
          </View>
          <Text style={styles.subtitle}>내 몬스터에게 조언을 남겨주세요!</Text>

          {/* Timer bar */}
          <View style={styles.timerTrack}>
            <Animated.View style={[styles.timerFill, { width: progressWidth }]} />
          </View>

          {/* Input */}
          <View style={styles.inputBox}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="상대에게 어필이 될만한 프롬프트를 입력해보세요. ex) 좀 더 부드러운 말투로 말해"
              placeholderTextColor="#9CA3AF"
              multiline
              style={styles.input}
              maxLength={maxLength}
            />
            <Text style={styles.counter}>{text.length}/{maxLength}</Text>
          </View>

          {/* Submit */}
          <GradientButton title="입력 완료" onPress={handleSubmit} style={{ marginTop: 12 }} />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    width: '92%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: '#111827',
  },
  subtitle: {
    color: '#6B7280',
    fontSize: 13,
    marginTop: 6,
    marginBottom: 10,
  },
  timerTrack: {
    height: 14,
    borderRadius: 8,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  timerFill: {
    height: '100%',
    backgroundColor: '#6B7280',
    borderRadius: 8,
  },
  inputBox: {
    marginTop: 10,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    padding: 10,
  },
  input: {
    minHeight: 120,
    textAlignVertical: 'top',
    color: '#111827',
    fontSize: 14,
  },
  counter: {
    alignSelf: 'flex-end',
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 6,
  },
});