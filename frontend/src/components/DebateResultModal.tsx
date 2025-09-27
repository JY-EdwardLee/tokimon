import React from 'react';
import { Modal, View, Text, StyleSheet, Pressable, Image, ViewStyle, ImageSourcePropType, ScrollView } from 'react-native';

export type DebateSide = {
  name: string;
  avatar: ImageSourcePropType;
  scores: {
    wit?: number | string | null; // 재치(위트)
    engagement?: number | string | null; // 몰입감(참여도)
    persuasion?: number | string | null; // 설득력
    persona?: number | string | null; // 캐릭터성(매력)
    total?: number | string | null; // 총합
  };
};

export type DebateResultModalProps = {
  visible: boolean;
  left: DebateSide;
  right: DebateSide;
  onClose?: () => void;
  containerStyle?: ViewStyle;
};

export const DebateResultModal: React.FC<DebateResultModalProps> = ({ visible, left, right, onClose, containerStyle }) => {
  // 안전 가드: scores가 undefined/null일 수 있으므로 빈 객체로 폴백
  const L = (left?.scores ?? {}) as DebateSide['scores'] & Record<string, any>;
  const R = (right?.scores ?? {}) as DebateSide['scores'] & Record<string, any>;

  const rows: Array<{ key: keyof DebateSide['scores']; label: string }> = [
    { key: 'wit', label: '재치(위트)' },
    { key: 'engagement', label: '몰입감(참여도)' },
    { key: 'persuasion', label: '설득력' },
    { key: 'persona', label: '캐릭터성(매력)' },
    { key: 'total', label: '총합' },
  ];

  const fmt = (v: number | string | null | undefined) => (v === null || v === undefined || v === '' ? '???점' : `${v}점`);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={[styles.card, containerStyle]}>          
          {/* 닫기(X) 버튼 */}
          {onClose && (
            <Pressable
              style={styles.exitPill}
              onPress={onClose}
              accessibilityLabel="닫기"
              hitSlop={8}
            >
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>닫기</Text>
            </Pressable>
          )}
          <ScrollView contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>토론 결과</Text>

            {/* 아바타 라인 */}
            <View style={styles.avatarsRow}>
              <View style={styles.avatarCol}>
                <Image source={left.avatar} style={styles.avatarImg} resizeMode="contain" />
                <Text style={styles.avatarName}>{left.name}</Text>
              </View>
              <View style={styles.avatarCol}>
                <Image source={right.avatar} style={[styles.avatarImg, { transform: [{ scaleX: -1 }] }]} resizeMode="contain" />
                <Text style={styles.avatarName}>{right.name}</Text>
              </View>
            </View>

            {/* 점수 표 */}
            <View style={styles.table}>
              {rows.map((r, idx) => (
                <View key={r.key as string}>
                  {/* 한 줄 */}
                  <View style={styles.row}>                    
                    <Text style={styles.scoreText}>{fmt(L[r.key])}</Text>
                    <Text style={styles.metricText}>{r.label}</Text>
                    <Text style={styles.scoreText}>{fmt(R[r.key])}</Text>
                  </View>
                  {/* 구분선 (마지막 제외) */}
                  {idx < rows.length - 1 && <View style={styles.divider} />}
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// 예시 사용법 (주석)
// <DebateResultModal
//   visible={visible}
//   left={{
//     name: '마루',
//     avatar: require('../../assets/monster/blue_level_3.png'),
//     scores: { logic: 52, delivery: 62, attitude: 76, speed: 33, total: null },
//   }}
//   right={{
//     name: '꽁이',
//     avatar: require('../../assets/monster/yellow_level_3.png'),
//     scores: { logic: 58, delivery: 41, attitude: 87, speed: 33, total: null },
//   }}
//   onClose={() => setVisible(false)}
// />

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#F3F6FB', // 배경 그라데이션 느낌을 단색으로 근사
    borderRadius: 22,
    paddingTop: 16,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  exitPill: {
    position: 'absolute',
    right: 12,
    top: 12,
    paddingHorizontal: 12,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  exitPillText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },

  title: {
    textAlign: 'center',
    color: '#111827',
    fontSize: 22,
    fontWeight: '900',
    marginTop: 8,
    marginBottom: 12,
  },

  avatarsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 4,
    marginBottom: 12,
  },
  avatarCol: {
    width: '45%',
    alignItems: 'center',
  },
  avatarImg: {
    width: 120,
    height: 120,
  },
  avatarName: {
    marginTop: 6,
    color: '#4B5563',
    fontSize: 12,
    fontWeight: '700',
  },

  table: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 12,
    marginHorizontal: 4,
    // iOS shadow
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    // Android shadow
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  metricText: {
    color: '#6B7280',
    fontSize: 14,
    fontWeight: '800',
  },
  scoreText: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '800',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(0,0,0,0.08)',
  },
});
