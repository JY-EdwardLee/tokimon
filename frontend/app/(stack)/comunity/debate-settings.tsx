import React from 'react';
import { View, Text, StyleSheet, Pressable, Image, ScrollView, Platform, Alert, Modal, Animated } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../src/theme/colors';
import { TextField } from '../../../src/components/TextField';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { FocusAwareKeyboardAvoider } from '../../../src/components/FocusAwareKeyboardAvoider';
import { createCommunityRoom } from '../../../src/services/rooms';
import { getJson } from '../../../src/utils/api';
import { useCommunityRoomWS } from '../../../src/hooks/useCommunityRoomWS';

const MONSTERS = [
  require('../../../assets/monster/blue_level_3.png'),
  require('../../../assets/monster/yellow_level_3.png'),
];

// 서버 주제 테이블 반영 (idx, title, positionA/B)
const TOPICS: Array<{ idx: number; title: string; positionA: string; positionB: string }> = [
  { idx: 1, title: '4족 보행 동물 바지 논쟁', positionA: '다리 네개에 모두 입힌다', positionB: '하반신에만 입힌다' },
  { idx: 2, title: '복숭아 선호도', positionA: '딱복 (딱딱한 복숭아)', positionB: '물복 (물컹한 복숭아)' },
  { idx: 3, title: '실수의 무게', positionA: '도와주려다 그릇 10개 깬 애', positionB: '장난치다가 그릇 1개 깬 애' },
  { idx: 4, title: '깻잎 논쟁', positionA: '다른 이성이 깻잎 떼줘도 된다', positionB: '다른 이성이 깻잎 떼주면 안된다' },
  { idx: 5, title: '새우 논쟁', positionA: '다른 이성이 새우껍질 까줘도 된다', positionB: '다른 이성이 새우껍질 까주면 안된다' },
  { idx: 6, title: '라면 조리법', positionA: '스프 먼저 넣는다', positionB: '면 먼저 넣는다' },
  { idx: 7, title: '극한의 선택 1', positionA: '똥맛 카레', positionB: '카레맛 똥' },
  { idx: 8, title: '극한의 선택 2', positionA: '토맛 토마토', positionB: '토마토맛 토' },
  { idx: 9, title: '탕수육 섭취법', positionA: '부먹 (부어먹기)', positionB: '찍먹 (찍어먹기)' },
  { idx: 10, title: '소문의 딜레마', positionA: '똥 먹었는데 소문 안나기', positionB: '똥 안먹었는데 먹었다고 소문나기' },
  { idx: 11, title: '긴급상황 우선순위', positionA: '목욕탕 화재시 얼굴 가리기', positionB: '목욕탕 화재시 중요부위 가리기' },
];

export default function DebateSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    title?: string;
    desc?: string;
    isPrivate?: string; // '1' | '0'
    password?: string;
    userMonsterId?: string;
    category?: string;
    // edit mode
    edit?: string; // '1' for edit
    roomIdx?: string;
    // optional prefill
    debateMode?: 'MONSTER_FREE' | 'USER_CHOICE';
    topicSelectionType?: 'DIRECT' | 'RANDOM';
    debateTopicIdx?: string;
    hostPosition?: 'A' | 'B';
  }>();

  const isEdit = (params.edit === '1');
  // 편집 모드에서 사용할 roomId
  const roomId = React.useMemo(() => {
    const raw = params.roomIdx;
    const n = raw != null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : undefined;
  }, [params.roomIdx]);
  // WebSocket 액션 훅: 편집 모드일 때만 실질적으로 사용
  const { updateSettings } = useCommunityRoomWS(roomId);
  // 토론 방식: monster_free | user_guided
  const [mode, setMode] = React.useState<'monster_free' | 'user_guided'>(
    params.debateMode === 'USER_CHOICE' ? 'user_guided' : 'monster_free'
  );
  // 주제 선택 방식: manual | random
  const [topicMode, setTopicMode] = React.useState<'manual' | 'random'>(
    params.topicSelectionType === 'RANDOM' ? 'random' : 'manual'
  );
  const [topic, setTopic] = React.useState(''); // 표시용 타이틀
  const [selectedTopicIdx, setSelectedTopicIdx] = React.useState<number | null>(
    params.debateTopicIdx != null ? Number(params.debateTopicIdx) : null
  );
  const [topicModalVisible, setTopicModalVisible] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  // 호스트 주장 선택 (기본 미선택)
  const [hostPosition, setHostPosition] = React.useState<'A' | 'B' | null>(
    (params.hostPosition as any) || null
  );
  // (임시) 내 몬스터 이미지: 이전 선택을 저장하는 별도 컨텍스트가 없다면 기본값 유지
  const myMonsterImg = MONSTERS[0];

  // 편집 모드일 때 서버에서 기존 방 정보를 불러와 프리필
  React.useEffect(() => {
    if (!isEdit) return;
    const roomId = params.roomIdx ? Number(params.roomIdx) : undefined;
    if (!roomId) return;
    (async () => {
      try {
        const resp: any = await getJson<any>(`/community/rooms/${roomId}`);
        const d = resp?.data ?? resp; // 백엔드 응답 래핑 고려
        if (!d) return;
        // 공통
        try { if (d.roomTitle) (params as any).title = d.roomTitle; } catch {}
        try { if (typeof d.isPrivate === 'boolean') (params as any).isPrivate = d.isPrivate ? '1' : '0'; } catch {}
        try { if (d.roomDetail != null) (params as any).desc = d.roomDetail; } catch {}
        try { if (d.hostMonstersIdx != null) (params as any).userMonsterId = String(d.hostMonstersIdx); } catch {}
        // 토론 전용
        if (d.debateMode) setMode(d.debateMode === 'USER_CHOICE' ? 'user_guided' : 'monster_free');
        if (d.topicSelectionType) setTopicMode(d.topicSelectionType === 'RANDOM' ? 'random' : 'manual');
        if (d.debateTopicIdx != null) setSelectedTopicIdx(Number(d.debateTopicIdx));
        if (d.hostPosition) setHostPosition(d.hostPosition);
      } catch (e) {
        // 프리필 실패는 치명적이지 않으므로 무시
      }
    })();
  }, [isEdit, params.roomIdx]);

  const onConfirm = async () => {
    if (submitting) return;
    if (topicMode === 'manual' && !selectedTopicIdx) {
      Alert.alert('토론 주제를 선택해주세요.');
      return;
    }
    if (!hostPosition) {
      Alert.alert('진영 선택', 'A 또는 B 주장을 선택해주세요.');
      return;
    }
    try {
      setSubmitting(true);
      const title = params.title || '제목 없음';
      const isPrivate = params.isPrivate === '1';
      const roomDetail = params.desc || '';
      const hostMonstersIdx = params.userMonsterId ? Number(params.userMonsterId) : undefined; // 서버의 내 몬스터 ID 직접 사용
      const password = (params as any).password ? String((params as any).password) : undefined;
      if (hostMonstersIdx == null || Number.isNaN(hostMonstersIdx)) {
        Alert.alert('안내', '방장 몬스터 선택에 실패했습니다. 이전 화면에서 다시 시도해 주세요.');
        return;
      }

      const debateMode = mode === 'monster_free' ? 'MONSTER_FREE' : 'USER_CHOICE';
      const topicSelectionType = topicMode === 'manual' ? 'DIRECT' : 'RANDOM';

      if (isEdit) {
        const roomId = params.roomIdx ? Number(params.roomIdx) : undefined;
        if (!roomId) throw new Error('roomIdx가 없습니다.');
        const body: any = {
          hostMonstersIdx,
          roomTitle: title,
          isPrivate,
          roomDetail,
          ...(isPrivate && password ? { password } : {}),
          debateMode,
          topicSelectionType,
          ...(topicSelectionType === 'DIRECT' ? { debateTopicIdx: selectedTopicIdx! } : {}),
          hostPosition,
        };
        await updateSettings(body);
        Alert.alert('설정이 저장되었습니다.');
        router.back();
        return;
      }

      const normalizedHostPos = (hostPosition || 'A').toString().trim().toUpperCase() === 'B' ? 'B' : 'A';
      const payload: any = {
        communityType: 1,
        roomTitle: title,
        isPrivate,
        hostMonstersIdx,
        roomDetail,
        ...(isPrivate && password ? { password } : {}),
        additionalInfo:
          topicSelectionType === 'DIRECT'
            ? {
                debateMode,
                topicSelectionType: 'DIRECT',
                debateTopicIdx: selectedTopicIdx!,
                hostPosition: normalizedHostPos,
              }
            : {
                debateMode,
                topicSelectionType: 'RANDOM',
                hostPosition: normalizedHostPos,
              },
      };
      try { console.log('[DEBATE][create][payload]', JSON.stringify(payload)); } catch {}

      const resp = await createCommunityRoom(payload);
      if (resp?.success && resp.data) {
        const { roomIdx, roomType, debateRoomIdx, roomTitle, topicTitle, hostPosition, positionA, positionB } = resp.data as any;
        const q = {
          role: 'host',
          category: '1:1 토론배틀',
          title: roomTitle || title,
          topic: topicTitle || undefined,
          topicMode: topicMode,
          mode,
          monsterIdx: String(hostMonstersIdx),
          roomIdx: String(roomIdx),
          debateRoomIdx: debateRoomIdx != null ? String(debateRoomIdx) : undefined,
          roomType,
          hostPosition: hostPosition || undefined,
          positionA: positionA || undefined,
          positionB: positionB || undefined,
        } as any;
        router.push({ pathname: '/comunity/waiting', params: q } as any);
      } else {
        Alert.alert('방 생성 실패', resp?.message || '알 수 없는 오류가 발생했습니다.');
      }
    } catch (e: any) {
      Alert.alert('방 생성 실패', e?.message || '네트워크 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const modeDesc = mode === 'monster_free'
    ? '몬스터가 사용자의 간섭 없이 자유롭게 토론합니다.'
    : '사용자의 응답에 따라 토론이 진행됩니다.';

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: (insets.bottom || 0) + 12 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <FocusAwareKeyboardAvoider>
          {({ animatedStyle, containerOnLayout, fieldOnLayout, onFieldFocus }) => (
            <Animated.View style={animatedStyle}>
        <View style={styles.card} onLayout={containerOnLayout}>
          {/* 헤더 */}
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>{isEdit ? '토론 설정 변경' : '토론 방식 선택'}</Text>
            <Pressable style={styles.headerClose} hitSlop={8} onPress={() => router.back()}>
              <Ionicons name="close" size={20} color="#1F1F1F" />
            </Pressable>
          </View>

          {/* 모드 선택 세그먼트 */}
          <View style={styles.segmentRow}>
            <Pressable
              style={[styles.segmentBtn, mode === 'monster_free' && styles.segmentSelected]}
              onPress={() => setMode('monster_free')}
            >
              <Text style={[styles.segmentText, mode === 'monster_free' && styles.segmentTextSelected]}>몬스터 자유 토론</Text>
            </Pressable>
            <Pressable
              style={[styles.segmentBtn, mode === 'user_guided' && styles.segmentSelected]}
              onPress={() => setMode('user_guided')}
            >
              <Text style={[styles.segmentText, mode === 'user_guided' && styles.segmentTextSelected]}>사용자 응답 선택</Text>
            </Pressable>
          </View>

          {/* 설명 박스 */}
          <View style={styles.descBox}>
            <Text style={styles.descText}>{modeDesc}</Text>
          </View>

          {/* 주제 선택 */}
          <Text style={styles.sectionTitle}>토론 주제 선택</Text>
          <View style={styles.segmentRow}>
            <Pressable
              style={[styles.segmentBtn, topicMode === 'manual' && styles.segmentSelected]}
              onPress={() => {
                setTopicMode('manual');
              }}
            >
              <Text style={[styles.segmentText, topicMode === 'manual' && styles.segmentTextSelected]}>직접 선택</Text>
            </Pressable>
            <Pressable
              style={[styles.segmentBtn, topicMode === 'random' && styles.segmentSelected]}
              onPress={() => {
                // 랜덤 선택 시 이전 수동 선택한 주제 텍스트가 남지 않도록 초기화
                setTopicMode('random');
                setTopic('');
                setSelectedTopicIdx(null);
              }}
            >
              <Text style={[styles.segmentText, topicMode === 'random' && styles.segmentTextSelected]}>랜덤</Text>
            </Pressable>
          </View>

          {topicMode === 'manual' ? (
            <>
              <Pressable style={styles.capsuleBtn} onPress={() => setTopicModalVisible(true)}>
                <Text style={styles.capsuleText}>{topic || '주제 선택'}</Text>
              </Pressable>

              <Modal
                visible={topicModalVisible}
                animationType="fade"
                transparent
                onRequestClose={() => setTopicModalVisible(false)}
              >
                <Pressable style={styles.modalOverlay} onPress={() => setTopicModalVisible(false)}>
                  <Pressable style={styles.modalPanel} onPress={() => {}}>
                    <View style={styles.modalHeaderRow}>
                      <Text style={styles.modalTitle}>주제 선택</Text>
                      <Pressable hitSlop={8} onPress={() => setTopicModalVisible(false)}>
                        <Ionicons name="close" size={18} color="#1F1F1F" />
                      </Pressable>
                    </View>
                    <ScrollView style={styles.modalList}>
                      {TOPICS.map((t) => (
                        <Pressable
                          key={t.idx}
                          style={styles.modalItem}
                          onPress={() => { setSelectedTopicIdx(t.idx); setTopic(t.title); setTopicModalVisible(false); }}
                        >
                          <Text style={styles.modalItemText}>{t.title}</Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </Pressable>
                </Pressable>
              </Modal>
            </>
          ) : (
            <View onLayout={fieldOnLayout('topic')}>
              <TextField
                placeholder="랜덤으로 선택됩니다."
                value={topic}
                onChangeText={setTopic as any}
                editable={false}
                placeholderTextColor="#6E7CA0"
                inputColor="#000"
                containerStyle={styles.inputContainer}
              />
            </View>
          )}

          {/* 주장 섹션 (수동 선택 시 각 주장 텍스트, 기본은 A/B 레이블) */}
          {(() => {
            const topicMeta = TOPICS.find(t => t.idx === selectedTopicIdx || t.title === topic);
            const labelA = topicMode === 'manual' && topicMeta ? topicMeta.positionA : 'A 주장';
            const labelB = topicMode === 'manual' && topicMeta ? topicMeta.positionB : 'B 주장';
            return (
              <View style={styles.advocateRow}>
                {/* A 주장 영역 */}
                <Pressable
                  style={styles.advocateCol}
                  onPress={() => setHostPosition('A')}
                  accessibilityRole="button"
                  accessibilityLabel={`좌측 주장 선택: ${labelA}`}
                >
                  <Text style={styles.advocateLabel}>{labelA}</Text>
                  {hostPosition === 'A' ? (
                    <Image source={myMonsterImg} style={styles.monsterImg} resizeMode="contain" />
                  ) : (
                    <View style={styles.placeholderBox} />
                  )}
                </Pressable>

                {/* B 주장 영역 */}
                <Pressable
                  style={styles.advocateCol}
                  onPress={() => setHostPosition('B')}
                  accessibilityRole="button"
                  accessibilityLabel={`우측 주장 선택: ${labelB}`}
                >
                  <Text style={styles.advocateLabel}>{labelB}</Text>
                  {hostPosition === 'B' ? (
                    <Image source={myMonsterImg} style={styles.monsterImg} resizeMode="contain" />
                  ) : (
                    <View style={styles.placeholderBox} />
                  )}
                </Pressable>
              </View>
            );
          })()}

          {/* 하단 버튼 */}
          <Pressable style={[styles.confirmBtn, submitting && { opacity: 0.6 }]} onPress={onConfirm}>
            <Text style={styles.confirmText}>{submitting ? (isEdit ? '저장 중...' : '이동 중...') : (isEdit ? '저장' : '설정하기')}</Text>
          </Pressable>
        </View>
            </Animated.View>
          )}
        </FocusAwareKeyboardAvoider>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    position: 'relative',
  },
  headerTitle: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 18,
    textAlign: 'center',
  },
  headerClose: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#F5F7FB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSelected: {
    backgroundColor: '#E8EEFF',
    borderColor: '#D0DAFF',
  },
  segmentText: {
    color: '#5B6B86',
    fontWeight: '700',
  },
  segmentTextSelected: {
    color: '#1F1F1F',
  },
  descBox: {
    marginTop: 10,
    marginBottom: 12,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#F2F4F8',
    borderWidth: 1,
    borderColor: colors.border,
  },
  descText: {
    color: '#6E7CA0',
    fontSize: 12,
    lineHeight: 18,
  },
  sectionTitle: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 14,
    marginBottom: 8,
    marginTop: 6,
    textAlign: 'center',
  },
  inputContainer: {
    marginTop: 8,
    backgroundColor: '#fff',
    borderColor: colors.border,
    borderWidth: 1,
  },
  dropdownWrap: {
    marginTop: 8,
    position: 'relative',
  },
  dropdownHeader: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: {
    color: '#1F1F1F',
    fontWeight: '700',
  },
  dropdownList: {
    position: 'absolute',
    top: 52,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    zIndex: 50,
    ...Platform.select({ android: { elevation: 8 } }),
  },
  dropdownItem: {
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  capsuleBtn: {
    marginTop: 8,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F5F7FB',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  capsuleText: {
    color: '#1F1F1F',
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalPanel: {
    width: '95%',
    maxHeight: '80%',
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    ...Platform.select({ android: { elevation: 8 } }),
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    flex: 1,
    textAlign: 'center',
    fontWeight: '900',
    color: '#1F1F1F',
  },
  modalList: {
    paddingVertical: 8,
  },
  modalItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalItemText: {
    color: '#1F1F1F',
    fontWeight: '700',
  },
  advocateRow: {
    marginTop: 16,
    flexDirection: 'column',
    gap: 12,
  },
  advocateCol: {
    alignItems: 'center',
    width: '100%',
  },
  advocateLabel: {
    color: '#1F1F1F',
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
  },
  monsterImg: {
    width: 110,
    height: 110,
  },
  placeholderBox: {
    width: 110,
    height: 110,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#D1D5DB',
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monsterName: {
    color: '#1F1F1F',
    fontWeight: '900',
    marginTop: 6,
  },
  confirmBtn: {
    marginTop: 18,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F2F3F7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  confirmText: {
    color: '#1F1F1F',
    fontSize: 16,
    fontWeight: '800',
  },
});
