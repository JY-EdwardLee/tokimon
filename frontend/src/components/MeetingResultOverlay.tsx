import React from 'react';
import { Modal, Pressable, View, Text, StyleSheet, Image, Animated, Easing, useWindowDimensions, ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveMonsterImage } from '../utils/monsterImages';

const blueMonster = resolveMonsterImage({ type: 3, level: 3 });
const redMonster = resolveMonsterImage({ type: 1, level: 3 });
const heartImg = require('../../assets/heart.png');

export type MeetingResultOverlayProps = {
  visible: boolean;
  leftPercent: number; // myAffinity
  rightPercent: number; // oppAffinity
  onClose?: () => void; // backdrop or X
  onExit?: () => void; // top-right red button
  leftImage?: ImageSourcePropType;
  rightImage?: ImageSourcePropType;
  leftName?: string;
  rightName?: string;
};

export const MeetingResultOverlay: React.FC<MeetingResultOverlayProps> = ({ visible, leftPercent, rightPercent, onClose, onExit, leftImage, rightImage, leftName, rightName }) => {
  const left = Math.max(0, Math.min(100, Math.round(leftPercent)));
  const right = Math.max(0, Math.min(100, Math.round(rightPercent)));
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Downscale for small screens (even more conservative)
  const s = Math.min(1, height / 1050);
  const monSize = Math.round(160 * s);
  const bubbleW = Math.round(140 * s);
  const bubbleH = Math.max(60, Math.round(80 * s));
  const heartSize = Math.round(56 * s);
  const barWidth = Math.round(150 * s);
  const barHeight = Math.max(8, Math.round(10 * s));
  const monsterMb = Math.round(32 * s);
  const percentFont = Math.max(12, Math.round(14 * s));
  const titleFont = Math.max(16, Math.round(18 * s));

  // Animate bars toward the heart
  const leftAnim = React.useRef(new Animated.Value(0)).current;   // 0..100
  const rightAnim = React.useRef(new Animated.Value(0)).current;  // 0..100

  React.useEffect(() => {
    if (visible) {
      leftAnim.setValue(0);
      rightAnim.setValue(0);
      Animated.parallel([
        Animated.timing(leftAnim, { toValue: left, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
        Animated.timing(rightAnim, { toValue: right, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      ]).start();
    } else {
      // reset when closed
      leftAnim.stopAnimation();
      rightAnim.stopAnimation();
      leftAnim.setValue(0);
      rightAnim.setValue(0);
    }
  }, [visible, left, right]);

  const leftWidth = leftAnim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });
  const rightWidth = rightAnim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });

  // Fallbacks
  const leftSrc = leftImage ?? blueMonster;
  const rightSrc = rightImage ?? redMonster;
  const leftLabel = (leftName && leftName.trim()) ? leftName : '마루';
  const rightLabel = (rightName && rightName.trim()) ? rightName : '꿍이';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.card, { marginTop: (insets.top || 0) + 6, maxHeight: '82%' }]} onPress={() => { /* stop backdrop */ }}>
          {/* Top bar with exit pill */}
          <View style={[styles.topBar, { paddingTop: 12, paddingBottom: 8 }]}>
            <View style={{ width: 64 }} />
            <Text style={[styles.pageTitle, { fontSize: titleFont }]}>소개팅 결과</Text>
          </View>

          {/* Monsters and bubbles */}
          <View style={styles.monsterRow}>
            <View style={[styles.monsterCol, { marginBottom: monsterMb }]}>
              <Image source={leftSrc} style={[styles.mon, { width: monSize, height: monSize }]} resizeMode="contain" />
              <Text style={styles.name}>{leftLabel}</Text>
            </View>
            <View style={[styles.bubbleLeft, { width: bubbleW, height: bubbleH }]} />
          </View>

          <View style={styles.centerArea}>
            {/* Left bar */}
            <View style={[styles.barWithLabelLeft, { width: barWidth }]}>
              <View style={[styles.pinkTrack, styles.pinkTrackLeft, { height: barHeight }]}>
                <Animated.View style={[styles.pinkFill, { width: leftWidth, height: barHeight }]} />
              </View>
              <Text style={[styles.percentText, styles.percentLeft, { fontSize: percentFont }]}>{left}%</Text>
            </View>

            <Image source={heartImg} style={[styles.heart, { width: heartSize, height: heartSize }]} resizeMode="contain" />

            {/* Right bar */}
            <View style={[styles.barWithLabelRight, { width: barWidth }]}>
              <View style={[styles.pinkTrack, styles.pinkTrackRight, { height: barHeight }]}>
                <Animated.View style={[styles.pinkFill, { width: rightWidth, height: barHeight }]} />
              </View>
              <Text style={[styles.percentText, styles.percentRight, { fontSize: percentFont }]}>{right}%</Text>
            </View>
          </View>

          <View style={styles.monsterRowBottom}>
            <View style={[styles.bubbleRight, { width: bubbleW, height: bubbleH }]} />
            <View style={[styles.monsterCol, { marginBottom: monsterMb }]}>
              <Image source={rightSrc} style={[styles.mon, { width: monSize, height: monSize, transform: [{ scaleX: -1 }] }]} resizeMode="contain" />
              <Text style={styles.name}>{rightLabel}</Text>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.25)',
    padding: 12,
    justifyContent: 'flex-start',
  },
  card: {
    marginTop: 45,
    height: '87%',
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    overflow: 'hidden',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 18,
    paddingBottom: 12,
  },
  pageTitle: { fontSize: 20, fontWeight: '900', color: '#111827', fontFamily: '800SemiBoldPoppins', textAlign: 'center' },
  exitPill: {
    backgroundColor: '#E74C3C',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  exitPillText: { color: '#fff', fontWeight: '800', fontSize: 12 },

  monsterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginTop: 6,
  },
  monsterRowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginTop: 18,
  },
  monsterCol: { alignItems: 'center', marginBottom: 55 },
  mon: { width: 200, height: 200, marginHorizontal: -20 },
  name: { marginTop: 6, fontWeight: '800', color: '#111827' },
  bubbleLeft: {
    width: 160,
    height: 100,
    backgroundColor: '#fff',
    borderRadius: 14,
    marginHorizontal: 10,
  },
  bubbleRight: {
    width: 160,
    height: 100,
    backgroundColor: '#fff',
    borderRadius: 14,
    marginHorizontal: 10,
  },
  centerArea: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginTop: 6,
  },
  heart: { width: 80, height: 80, zIndex: 2 },
  pinkTrack: {
    width: '100%',
    height: 13,
    borderRadius: 8,
    backgroundColor: '#F4C9D0',
    overflow: 'hidden',
  },
  pinkTrackLeft: {
    flexDirection: 'row-reverse',
  },
  pinkTrackRight: {
    // normal
  },
  pinkFill: {
    height: '100%',
    backgroundColor: '#F09AB0',
  },
  pinkFillLeft: {
    height: '100%',
    backgroundColor: '#F09AB0',
  },
  barWithLabelLeft:  { width: 180, alignItems: 'flex-end',  marginRight: 8 },
  barWithLabelRight: { width: 180, alignItems: 'flex-start', marginLeft: 8 },
  percentText: { marginTop: 8, fontWeight: '900', color: '#111827', fontSize: 16, width: 48, textAlign: 'center' },
  percentLeft: { textAlign: 'right', alignSelf: 'center' },
  percentRight: { textAlign: 'left', alignSelf: 'center' },

  noticePill: {
    alignSelf: 'stretch',
    marginHorizontal: 12,
    marginVertical: 12,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  noticeText: { color: '#6B7280', fontWeight: '800' },
});
