import React, { useEffect, useState } from 'react';
import { StyleSheet, View, ViewProps, KeyboardAvoidingView, Platform, ScrollView, TouchableWithoutFeedback, Keyboard, ColorValue } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../theme/colors';

interface ScreenContainerProps extends ViewProps {
  gradientColors?: [ColorValue, ColorValue, ...ColorValue[]];
  /** 키보드 회피 활성화 (기본값: true) */
  keyboardAvoidingEnabled?: boolean;
  /** 스크롤 가능 래핑 (기본값: true) — 폼 화면에서 유용 */
  scrollable?: boolean;
  /** 헤더 높이 등으로 인해 필요한 경우 키보드 오프셋 (기본값: 0) */
  keyboardVerticalOffset?: number;
}

export const ScreenContainer: React.FC<ScreenContainerProps> = ({ 
  children, 
  style, 
  gradientColors = [colors.backgroundStart, colors.backgroundEnd],
  keyboardAvoidingEnabled = true,
  scrollable = true,
  keyboardVerticalOffset = 0,
  ...rest 
}) => {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return (
    <LinearGradient
      colors={gradientColors}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={styles.flex}
    >
      {Platform.OS === 'ios' && keyboardAvoidingEnabled ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior="padding"
          keyboardVerticalOffset={keyboardVerticalOffset}
          enabled
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
            {scrollable ? (
              <ScrollView
                style={styles.flex}
                contentContainerStyle={[styles.scrollContent]}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                automaticallyAdjustKeyboardInsets
              >
                <View style={[styles.content, style]} {...rest}>
                  {children}
                </View>
              </ScrollView>
            ) : (
              <View style={[styles.content, style]} {...rest}>
                {children}
              </View>
            )}
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      ) : (
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          {scrollable ? (
            <ScrollView
              style={styles.flex}
              contentContainerStyle={[
                styles.scrollContent,
                keyboardHeight > 0 ? { paddingBottom: 24 + keyboardHeight } : null,
              ]}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <View style={[styles.content, style]} {...rest}>
                {children}
              </View>
            </ScrollView>
          ) : (
            <View
              style={[
                styles.content,
                keyboardHeight > 0 ? { paddingBottom: 24 + keyboardHeight } : null,
                style,
              ]}
              {...rest}
            >
              {children}
            </View>
          )}
        </TouchableWithoutFeedback>
      )}
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 64,
    paddingBottom: 24,
  },
});
