import React from 'react';
import { View, Text, StyleSheet, Pressable, Image, ScrollView, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors } from '../../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

// create.tsx의 MONSTERS 순서와 동일하게 맞춤: blue, green, yellow
const MONSTERS = [
  require('../../../assets/monster/blue_level_3.png'),
  require('../../../assets/monster/green_level_3.png'),
  require('../../../assets/monster/yellow_level_3.png'),
];

export default function DebateWaitingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    roomId?: string;
    title?: string;
    topic?: string;
    topicMode?: 'manual' | 'random' | string;
    mode?: 'monster_free' | 'user_guided' | string;
    monsterIdx?: string;
    category?: string; // '1:1 토론배틀' | '소개팅' | ...
    role?: 'host' | 'guest';
    ready?: '0' | '1';
  }>();

  const monsterIdx = params.monsterIdx ? Number(params.monsterIdx) : 0;
  const { width } = useWindowDimensions();
  // 화면 너비 기준으로 몬스터 이미지 크기 동적 조절 (96~120 범위)
  const imgSize = Math.min(120, Math.max(96, Math.floor(width * 0.28)));

  // 카테고리별 라벨
  const category = params.category || '1:1 토론배틀';
  const isDebate = category === '1:1 토론배틀' || category === '토론방';
  const myLabel = isDebate ? '부먹' : '여자';
  const oppLabel = isDebate ? '찍먹' : '남자';

  const role = params.role === 'guest' ? 'guest' : 'host';
  const isReady = params.ready === '1';

  // 렌더 순서: 호스트는 나 → 상대, 게스트는 상대 → 나
  const cards: Array<'me' | 'opponent'> = role === 'host' ? ['me', 'opponent'] : ['opponent', 'me'];

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <LinearGradient colors={['#EEF2FF', '#F8FAFF']} style={{ flex: 1 }}>
        <View style={styles.container}>
          {/* 헤더 */}
          <View style={styles.headerRow}>
            <Pressable hitSlop={8} onPress={() => router.back()} style={{ paddingRight: 8 }}>
              <Ionicons name="chevron-back" size={24} color="#1F2937" />
            </Pressable>
            <Text style={styles.title} numberOfLines={1}>
              {params.title || '토론방'}
            </Text>
            <View style={{ width: 24 }} />
          </View>
          <Text style={styles.subTitle}>{isDebate ? '토론방' : category}</Text>
          
          <ScrollView contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
            {/* 주제/모드 정보 */}
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                주제: {params.topic || (params.topicMode === 'random' ? '랜덤 주제' : '미정')}
              </Text>
              <Text style={styles.infoText}>방식: {params.mode === 'user_guided' ? '사용자 응답 선택' : '몬스터 자유 토론'}</Text>
            </View>

            {/* 참가자 카드 */}
            <View style={{ gap: 16, marginTop: 12 }}>
              {/* 첫 카드 */}
              <Text style={styles.sectionLabel}>{cards[0] === 'me' ? '나' : '상대'}</Text>
              <View style={styles.cardLarge}>
                <View style={styles.avatarWrap}>
                  <Image source={MONSTERS[(cards[0] === 'me' ? monsterIdx : monsterIdx + 1) % MONSTERS.length]} style={[styles.monsterImgLarge, { width: imgSize, height: imgSize }]} />
                  <View style={[styles.badge, cards[0] === 'me' ? styles.badgePrimary : styles.badgeSecondary]}>
                    <Text style={[styles.badgeText, cards[0] === 'me' ? null : { color: '#111827' }]}>{cards[0] === 'me' ? '나' : '상대'}</Text>
                  </View>
                </View>
                <View style={styles.middleCol}>
                  <Text style={styles.nameTextLarge} numberOfLines={1}>{cards[0] === 'me' ? '마루' : '상대'}</Text>
                  <Text style={styles.roleTextLarge}>{cards[0] === 'me' ? myLabel : oppLabel}</Text>
                </View>
                <View style={styles.actionsCol}>
                  <Pressable style={cards[0] === 'me' ? styles.pillBtn : styles.pillBtnSecondary} disabled={cards[0] !== 'me'}>
                    <Text style={styles.pillBtnText}>{cards[0] === 'me' ? '몬스터 변경' : '상세정보'}</Text>
                  </Pressable>
                  {cards[0] === 'me' && (
                    <Pressable style={styles.pillBtnSecondary}>
                      <Text style={styles.pillBtnText}>상세정보</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </View>

            {/* 두 번째 카드 */}
            <Text style={styles.sectionLabel}>{cards[1] === 'me' ? '나' : '상대'}</Text>
            <View style={styles.cardLargeDim}>
              <View style={styles.avatarWrap}>
                <Image source={MONSTERS[(cards[1] === 'me' ? monsterIdx : monsterIdx + 1) % MONSTERS.length]} style={[styles.monsterImgLarge, { width: imgSize, height: imgSize }]} />
                <View style={[styles.badge, cards[1] === 'me' ? styles.badgePrimary : styles.badgeSecondary]}>
                  <Text style={[styles.badgeText, cards[1] === 'me' ? null : { color: '#111827' }]}>{cards[1] === 'me' ? '나' : '상대'}</Text>
                </View>
              </View>
              <View style={styles.middleCol}>
                <Text style={styles.nameTextLarge}>{cards[1] === 'me' ? '마루' : '상대'}</Text>
                <Text style={styles.roleTextLarge}>{cards[1] === 'me' ? myLabel : oppLabel}</Text>
              </View>
              <View style={styles.actionsCol}>
                <Pressable style={styles.pillBtnSecondary} disabled>
                  <Text style={[styles.pillBtnText, { color: '#6B7280' }]}>상세정보</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>

          {/* 하단 버튼 */}
          <View style={styles.footer}>
            {role === 'host' ? (
              <>
                <Pressable style={styles.secondaryBtn} onPress={() => router.back()}>
                  <Text style={styles.secondaryText}>설정변경</Text>
                </Pressable>
                <Pressable style={styles.primaryBtn} onPress={() => {}}>
                  <Text style={styles.primaryText}>대화시작</Text>
                </Pressable>
              </>
            ) : (
              <Pressable style={styles.primaryBtn} onPress={() => {}}>
                <Text style={styles.primaryText}>{isReady ? '준비완료' : '준비'}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#1F1F1F', fontWeight: '900', fontSize: 28 },
  subTitle: { marginTop: 6, color: '#6B7280', fontWeight: '700' },
  infoBox: {
    marginTop: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
  },
  infoText: { color: '#374151', fontSize: 12, marginBottom: 4 },
  sectionLabel: { color: '#A0AEC0', fontWeight: '800', marginTop: 10, marginBottom: 6 },
  // Large participant cards
  cardLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderRadius: 20,
    padding: 16,
    gap: 14,
  },
  cardLargeDim: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderRadius: 20,
    padding: 16,
    gap: 14,
    opacity: 0.9,
  },
  avatarWrap: { position: 'relative' },
  monsterImgLarge: { width: 120, height: 120 },
  nameTextLarge: { color: '#111827', fontWeight: '900', fontSize: 20 },
  roleTextLarge: { color: '#6B7280', fontWeight: '900', marginTop: 6, fontSize: 14 },
  middleCol: { flex: 1, minWidth: 0 },
  actionsCol: { gap: 8, alignItems: 'flex-end' },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgePrimary: { backgroundColor: '#E5EDFF', borderColor: '#C7D2FE' },
  badgeSecondary: { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB' },
  badgeText: { color: '#1F2937', fontWeight: '900', fontSize: 10 },
  pillBtn: {
    backgroundColor: '#E5EDFF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  pillBtnSecondary: {
    backgroundColor: '#F3F4F6',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pillBtnText: { color: '#111827', fontWeight: '800', fontSize: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  cardDim: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderRadius: 16,
    padding: 12,
    gap: 12,
    opacity: 0.85,
  },
  monsterImg: { width: 64, height: 64 },
  nameText: { color: '#1F2937', fontWeight: '900' },
  roleText: { color: '#6B7280', fontWeight: '700', marginTop: 2 },
  smallBtn: {
    backgroundColor: '#E5EDFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  smallBtnDisabled: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  smallBtnText: { color: '#1F2937', fontWeight: '800', fontSize: 12 },
  footer: { flex: 1, justifyContent: 'flex-end', gap: 10 },
  secondaryBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  secondaryText: { color: '#1F2937', fontWeight: '800' },
  primaryBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: '#fff', fontWeight: '900' },
});
