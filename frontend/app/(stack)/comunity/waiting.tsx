import React from 'react';
import { View, Text, StyleSheet, Pressable, Image, ScrollView, useWindowDimensions, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors } from '../../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { MonsterSelectModal, MonsterKey, monsterImageByKey } from '../../../src/components/MonsterSelectModal';
import { Persona } from '../../../src/components/PersonaEditModal';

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
    // dating-join에서 시딩
    monKey?: string;
    pNickname?: string; pHobby?: string; pValues?: string; pJob?: string; pAge?: string; pGender?: string;
  }>();

  const monsterIdx = params.monsterIdx ? Number(params.monsterIdx) : 0;
  const { width } = useWindowDimensions();
  // 화면 너비 기준으로 몬스터 이미지 크기 동적 조절 (96~120 범위)
  const imgSize = Math.min(120, Math.max(96, Math.floor(width * 0.28)));

  // 대기방: '나'의 몬스터를 로컬 상태로 변경 (API 연동 없이 틀만)
  const DEFAULT_KEYS: MonsterKey[] = ['blue_level_3', 'green_level_3', 'yellow_level_3'];
  const initialKey: MonsterKey = DEFAULT_KEYS[monsterIdx % DEFAULT_KEYS.length];
  const [myMonsterKey, setMyMonsterKey] = React.useState<MonsterKey>(initialKey);
  const [modalVisible, setModalVisible] = React.useState(false);
  // 소개팅방에서만 사용: 내 몬스터의 페르소나 편집
  const [persona, setPersona] = React.useState<Persona>({ nickname: '마루', mbti: '', mood: '', oneLiner: '' });
  // 모달 제거: 별도 화면으로 분리

  // 카테고리별 라벨
  const category = params.category || '1:1 토론배틀';
  const isDebate = category === '1:1 토론배틀' || category === '토론방';
  const myLabel = isDebate ? '부먹' : '여자';
  const oppLabel = isDebate ? '찍먹' : '남자';

  const role = params.role === 'guest' ? 'guest' : 'host';
  const isReady = params.ready === '1';

  // dating-join 페이지에서 넘어온 초기값 시딩
  React.useEffect(() => {
    if (params.monKey) {
      const mk = params.monKey as MonsterKey;
      setMyMonsterKey(mk);
    }
    if (!isDebate) {
      const nick = params.pNickname ? String(params.pNickname) : undefined;
      const hobby = params.pHobby ? String(params.pHobby) : undefined;
      const values = params.pValues ? String(params.pValues) : undefined;
      const job = params.pJob ? String(params.pJob) : undefined;
      const age = params.pAge ? String(params.pAge) : undefined;
      const gender = params.pGender ? String(params.pGender) : undefined;
      if (nick || hobby || values || job || age || gender) {
        setPersona((prev) => ({
          nickname: nick ?? prev.nickname,
          mbti: prev.mbti,
          mood: values ?? prev.mood,
          oneLiner: hobby ?? prev.oneLiner,
        }));
      }
    }
  }, [params.monKey, params.pNickname, params.pHobby, params.pValues, params.pJob, params.pAge, params.pGender, isDebate]);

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
              {isDebate ? (
                <>
                  <Text style={styles.infoText}>
                    주제: {params.topic || (params.topicMode === 'random' ? '랜덤 주제' : '미정')}
                  </Text>
                  <Text style={styles.infoText}>방식: {params.mode === 'user_guided' ? '사용자 응답 선택' : '몬스터 자유 토론'}</Text>
                </>
              ) : (
                <Text style={styles.infoText}>테마: {params.title || '소개팅'}</Text>
              )}
            </View>

            {/* 참가자 카드 */}
            <View style={{ gap: 16, marginTop: 12 }}>
              {/* 첫 카드 */}
              <Text style={styles.sectionLabel}>{cards[0] === 'me' ? '나' : '상대'}</Text>
              <View style={styles.cardLarge}>
                <View style={styles.avatarWrap}>
                  <Image
                    source={cards[0] === 'me' ? monsterImageByKey(myMonsterKey) : MONSTERS[(monsterIdx + 1) % MONSTERS.length]}
                    style={[styles.monsterImgLarge, { width: imgSize, height: imgSize }]}
                  />
                  <View style={[styles.badge, cards[0] === 'me' ? styles.badgePrimary : styles.badgeSecondary]}>
                    <Text style={[styles.badgeText, cards[0] === 'me' ? null : { color: '#111827' }]}>{cards[0] === 'me' ? '나' : '상대'}</Text>
                  </View>
                </View>
                <View style={styles.middleCol}>
                  <Text style={styles.nameTextLarge} numberOfLines={1}>{cards[0] === 'me' ? (isDebate ? '마루' : (persona.nickname || '마루')) : '상대'}</Text>
                  <Text style={styles.roleTextLarge}>{cards[0] === 'me' ? myLabel : oppLabel}</Text>
                  {/* 소개팅방이면 간단한 페르소나 정보 표시 */}
                  {!isDebate && cards[0] === 'me' && (
                    <View style={{ marginTop: 6 }}>
                      {!!persona.oneLiner && <Text style={{ color: '#6B7280', fontSize: 12 }} numberOfLines={1}>{persona.oneLiner}</Text>}
                      <Text style={{ color: '#9CA3AF', fontSize: 11 }} numberOfLines={1}>
                        {(persona.mbti || 'MBTI?')} · {(persona.mood || '분위기?')}
                      </Text>
                    </View>
                  )}
                </View>
                <View style={styles.actionsCol}>
                  <Pressable
                    style={cards[0] === 'me' ? styles.pillBtn : styles.pillBtnSecondary}
                    disabled={cards[0] !== 'me'}
                    onPress={() => {
                      if (cards[0] === 'me') setModalVisible(true);
                    }}
                    accessibilityLabel="몬스터 변경"
                  >
                    <Text style={styles.pillBtnText}>{cards[0] === 'me' ? '몬스터 변경' : '상세정보'}</Text>
                  </Pressable>
                  {/* 소개팅방이면 페르소나 설정 버튼 노출 */}
                  {cards[0] === 'me' && !isDebate && (
                    <Pressable
                      style={styles.pillBtnSecondary}
                      onPress={() => {
                        router.push({
                          pathname: '/(stack)/comunity/persona-edit',
                          params: {
                            ...params,
                            pNickname: persona.nickname,
                            pHobby: persona.oneLiner,
                            pValues: persona.mood,
                          },
                        });
                      }}
                      accessibilityLabel="페르소나 설정"
                    >
                      <Text style={styles.pillBtnText}>페르소나 설정</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </View>

            {/* 두 번째 카드 */}
            <Text style={styles.sectionLabel}>{cards[1] === 'me' ? '나' : '상대'}</Text>
            <View style={styles.cardLargeDim}>
              <View style={styles.avatarWrap}>
                <Image
                  source={cards[1] === 'me' ? monsterImageByKey(myMonsterKey) : MONSTERS[(monsterIdx + 1) % MONSTERS.length]}
                  style={[styles.monsterImgLarge, { width: imgSize, height: imgSize }]}
                />
                <View style={[styles.badge, cards[1] === 'me' ? styles.badgePrimary : styles.badgeSecondary]}>
                  <Text style={[styles.badgeText, cards[1] === 'me' ? null : { color: '#111827' }]}>{cards[1] === 'me' ? '나' : '상대'}</Text>
                </View>
              </View>
              <View style={styles.middleCol}>
                <Text style={styles.nameTextLarge}>{cards[1] === 'me' ? '마루' : '상대'}</Text>
                <Text style={styles.roleTextLarge}>{cards[1] === 'me' ? myLabel : oppLabel}</Text>
              </View>
              <View style={styles.actionsCol}>
                {cards[1] === 'me' ? (
                  <>
                    <Pressable
                      style={styles.pillBtn}
                      onPress={() => setModalVisible(true)}
                      accessibilityLabel="몬스터 변경"
                    >
                      <Text style={styles.pillBtnText}>몬스터 변경</Text>
                    </Pressable>
                    {!isDebate && (
                      <Pressable
                        style={styles.pillBtnSecondary}
                        onPress={() => {
                          router.push({
                            pathname: '/(stack)/comunity/persona-edit',
                            params: {
                              ...params,
                              pNickname: persona.nickname,
                              pHobby: persona.oneLiner,
                              pValues: persona.mood,
                            },
                          });
                        }}
                        accessibilityLabel="페르소나 설정"
                      >
                        <Text style={styles.pillBtnText}>페르소나 설정</Text>
                      </Pressable>
                    )}
                  </>
                ) : (
                  <Pressable style={styles.pillBtnSecondary} disabled>
                    <Text style={[styles.pillBtnText, { color: '#6B7280' }]}>상세정보</Text>
                  </Pressable>
                )}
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
                <Pressable
                  style={styles.primaryBtn}
                  onPress={() => {
                    // 소개팅(카테고리)에서만 미팅룸으로 이동
                    if (!isDebate) {
                      // 준비 상태 체크 없이 즉시 입장 (추후 웹소켓 연동 시 가드 추가 예정)
                      const theme = params.topic ? String(params.topic) : '카페';
                      router.push({ pathname: '/(stack)/meeting-room', params: { theme } } as any);
                      return;
                    }
                    // 그 외 카테고리는 추후 전용 화면으로 연결
                    Alert.alert('아직 준비 중입니다', '해당 카테고리에서는 이 채팅 UI를 사용하지 않습니다.');
                  }}
                >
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
        {/* 몬스터 선택 모달: '나'만 변경 가능, 로컬 상태 반영 */}
        <MonsterSelectModal
          visible={modalVisible}
          selected={myMonsterKey}
          onClose={() => setModalVisible(false)}
          onSelect={(key) => {
            setMyMonsterKey(key);
            setModalVisible(false);
          }}
          title="몬스터 선택"
        />
        {/* 페르소나 편집: 별도 화면으로 분리됨 */}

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
