import React from 'react';
import { View, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Shadow } from 'react-native-shadow-2';
import { getBackgroundColors } from '../BackgroundColor';

const ICONS: Record<string, { focused: keyof typeof Ionicons.glyphMap; default: keyof typeof Ionicons.glyphMap; }> = {
  friends: { focused: 'people', default: 'people-outline' },
  home: { focused: 'home', default: 'home-outline' },
  community: { focused: 'people-circle', default: 'people-circle-outline' },
};

export default function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  const onPressTab = (routeKey: string, routeName: string, isFocused: boolean) => {
    const event = navigation.emit({
      type: 'tabPress',
      target: routeKey,
      canPreventDefault: true,
    });

    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(routeName as never);
    }
  };

  const LIFT = 35; // how much to raise the bar above the safe area (increase for clear effect)
  return (
    <View pointerEvents="box-none" style={[styles.wrapper]}> 

      {/* Tab Bar (overlay, absolutely positioned) */}
      {(() => {
        const focusedKey = state.routes[state.index]?.key;
        const normalize = (n: string) => (typeof n !== 'string') ? '' : n
          .split('/')
          .map(seg => seg.replace(/[()\[\]]/g, ''))
          .filter(seg => seg !== '' && seg !== 'index')
          .join('/')
          .toLowerCase();
        const has = (n: string, token: string) => normalize(n).split('/').includes(token);
        const focusedRoute = state.routes[state.index];
        const isHomeFocused = focusedRoute ? has(focusedRoute.name as any, 'home') : false;
        const colors = isHomeFocused ? (getBackgroundColors('monsterHome') as any) : (["#EEF3FF", "#F7F9FF"] as const);
        return (
          <View pointerEvents="box-none" style={[styles.barContainer, { bottom: (insets.bottom || 0) + LIFT }]}>
            {/* Rounded soft shadow using react-native-shadow-2 for Android/iOS consistency */}
            <Shadow
              // Dark(Home) | Light(기본)
              distance={isHomeFocused ? 8 : 1}           // Blur ~= distance → 4
              offset={isHomeFocused ? [0, 4] : [0, 0]}   // X:0, Y:0
              startColor={isHomeFocused ? 'rgba(0,0,0,0.06)' : 'rgba(0,0,0,0.15)'} 
              finalColor="rgba(0,0,0,0.00)"
              radius={32}
              // 라이트에서는 사방 그림자: sides 생략(=전체). 다크는 ['bottom'] 유지 권장.
              // sides={isHomeFocused ? ['bottom'] as any : undefined}
              viewStyle={{ borderRadius: 32, width: '100%', backgroundColor: 'transparent' }}
              containerViewStyle={{ borderRadius: 32, width: '100%', backgroundColor: 'transparent' }}
              style={{ borderRadius: 32, width: '100%', backgroundColor: 'transparent' }}
            >
              {/* Clipped content with gradient and tabs */}
              <View style={[styles.clipContainer, isHomeFocused && styles.clipContainerDark]}>
                <LinearGradient
                  colors={colors as any}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.gradientOverlay}
                />
                <View style={styles.tabRow}>
                  {(() => {
                    const focusedKey = state.routes[state.index]?.key;
                    const normalize = (n: string) => {
                      if (typeof n !== 'string') return '';
                      // remove parentheses segments like (app), (stack)
                      const cleaned = n
                        .split('/')
                        .map(seg => seg.replace(/[()\[\]]/g, ''))
                        .filter(seg => seg !== '' && seg !== 'index')
                        .join('/');
                      return cleaned.toLowerCase();
                    };
                    const has = (n: string, token: string) => normalize(n).split('/').includes(token);
                    // Build fixed slots: left=friends, center=home, right=community
                    const findByToken = (token: 'friends' | 'home' | 'community') => state.routes.find(r => has(r.name as any, token));
                    const left = findByToken('friends') ?? state.routes[0];
                    const center = findByToken('home') ?? state.routes[1] ?? state.routes[0];
                    const right = findByToken('community') ?? state.routes[2] ?? state.routes[0];
                    const slots = [left, center, right];
                    return slots.map((route, i) => {
                      if (!route) return null;
                      // icon map base uses token contained in normalized name
                      const norm = normalize(route.name as any);
                      const token = ['home','friends','community'].find(t => norm.split('/').includes(t)) || '';
                      const isFocused = route.key === focusedKey;
                      const onPress = () => {
                        onPressTab(route.key, route.name, isFocused);
                      };
                      const iconPack = ICONS[token] || { focused: 'ellipse', default: 'ellipse-outline' };
                      const iconName = isFocused ? iconPack.focused : iconPack.default;

                      return (
                        <TouchableOpacity
                          key={route.key}
                          accessibilityRole="button"
                          accessibilityState={isFocused ? { selected: true } : {}}
                          onPress={onPress}
                          style={[styles.tabItem]}
                          activeOpacity={0.8}
                        >
                          <View style={[
                            styles.iconWrap,
                            isHomeFocused
                              ? (isFocused ? styles.iconFocusedDark : styles.iconIdleDark)
                              : (isFocused ? styles.iconFocused : styles.iconIdle)
                          ]}>
                            <Ionicons
                              name={iconName}
                              size={24}
                              color={isHomeFocused ? (isFocused ? '#FFFFFF' : '#A7B0C0') : (isFocused ? '#1F1F1F' : '#6E7CA0')}
                            />
                          </View>
                        </TouchableOpacity>
                      );
                    });
                  })()}
                </View>
              </View>
            </Shadow>
          </View>
        );
      })()}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    overflow: 'visible',
  },
  barContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 32,
    backgroundColor: 'transparent',
  },
  clipContainer: {
    borderRadius: 32,
    overflow: 'hidden',
    paddingHorizontal: 24,
    paddingVertical: 14,
    width: '100%',
    minHeight: 68,
  },
  clipContainerDark: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)'
  },
  gradientOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 32,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    minWidth: 48,
    height: 40,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  iconFocused: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.04)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
  },
  iconIdle: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  iconFocusedDark: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  iconIdleDark: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)'
  },
});
