import React from 'react';
import { Keyboard, Animated, Easing, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type FocusLiftRenderApi = {
  animatedStyle: any;
  containerOnLayout: (e: any) => void;
  fieldOnLayout: (key: string) => (e: any) => void;
  onFieldFocus: (key: string) => void;
  keyboardVisible: boolean;
};

interface FocusAwareKeyboardAvoiderProps {
  children: (api: FocusLiftRenderApi) => React.ReactNode;
  liftMargin?: number; // extra margin under focused field
  bottomMargin?: number; // margin from keyboard top
  durationMs?: number;
}

export const FocusAwareKeyboardAvoider: React.FC<FocusAwareKeyboardAvoiderProps> = ({
  children,
  liftMargin = 8,
  bottomMargin = 12,
  durationMs = 160,
}) => {
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const translateY = React.useRef(new Animated.Value(0)).current;

  const [keyboardVisible, setKeyboardVisible] = React.useState(false);
  const [keyboardHeight, setKeyboardHeight] = React.useState(0);
  const [cardTop, setCardTop] = React.useState(0);
  const [focusedKey, setFocusedKey] = React.useState<string | null>(null);
  const fieldLayouts = React.useRef<Record<string, { y: number; h: number }>>({}).current;

  React.useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardVisible(true);
      setKeyboardHeight(e.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const animateLift = (to: number) => {
    Animated.timing(translateY, {
      toValue: -Math.max(0, to),
      duration: durationMs,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  React.useEffect(() => {
    if (!focusedKey) {
      animateLift(0);
      return;
    }
    const node = fieldLayouts[focusedKey];
    if (!node) return;
    const focusedBottom = cardTop + node.y + node.h + liftMargin;
    const available = winH - keyboardHeight - (insets.bottom || 0) - bottomMargin;
    const needed = focusedBottom - available;
    animateLift(needed > 0 ? needed : 0);
  }, [focusedKey, cardTop, keyboardHeight, winH, insets.bottom, liftMargin, bottomMargin]);

  const containerOnLayout = (e: any) => {
    const l = e?.nativeEvent?.layout;
    if (!l || typeof l.y !== 'number') return;
    setCardTop(l.y);
  };

  const fieldOnLayout = (key: string) => (e: any) => {
    const l = e?.nativeEvent?.layout;
    if (!l || typeof l.y !== 'number') return;
    fieldLayouts[key] = { y: l.y, h: typeof l.height === 'number' ? l.height : 0 };
  };

  const onFieldFocus = (key: string) => setFocusedKey(key);

  return (
    <>
      {children({
        animatedStyle: { transform: [{ translateY }] },
        containerOnLayout,
        fieldOnLayout,
        onFieldFocus,
        keyboardVisible,
      })}
    </>
  );
};
