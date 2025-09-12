import React from 'react';
import { View, Text, StyleSheet, Pressable, Image, ScrollView, Platform, Alert, Modal, Animated } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../src/theme/colors';
import { TextField } from '../../../src/components/TextField';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { FocusAwareKeyboardAvoider } from '../../../src/components/FocusAwareKeyboardAvoider';

const MONSTERS = [
  require('../../../assets/monster/blue_level_3.png'),
  require('../../../assets/monster/yellow_level_3.png'),
];

const PRESET_TOPICS = [
  'AI가 인간의 일자리에 미치는 영향',
  '재택근무 vs 출근: 어떤 방식이 더 효율적일까?',
  '채식 식단은 건강에 더 좋을까?',
  '스마트폰 사용 시간 제한이 필요한가?',
  '학교에서 코딩 교육을 의무화해야 할까?',
];

export default function DebateSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    title?: string;
    desc?: string;
    isPrivate?: string; // '1' | '0'
    password?: string;
    monsterIdx?: string;
    category?: string;
  }>();

  // 토론 방식: monster_free | user_guided
  const [mode, setMode] = React.useState<'monster_free' | 'user_guided'>('monster_free');
  // 주제 선택 방식: manual | random
  const [topicMode, setTopicMode] = React.useState<'manual' | 'random'>('manual');
  const [topic, setTopic] = React.useState('');
  const [topicModalVisible, setTopicModalVisible] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const onConfirm = () => {
    if (submitting) return; 
    if (topicMode === 'manual' && !topic.trim()) {
      Alert.alert('토론 주제를 선택해주세요.');
      return;
    }
    setSubmitting(true);
    const title = params.title || '제목 없음';
    const monsterIdx = params.monsterIdx ? Number(params.monsterIdx) : 0;
    const q = {
      roomId: String(Date.now()),
      title,
      topic: topicMode === 'manual' ? topic : '랜덤 주제',
      topicMode,
      mode,
      monsterIdx: String(monsterIdx),
      category: params.category || '1:1 토론배틀',
    } as const;
    router.push({ pathname: '/comunity/waiting', params: q } as any);
    setSubmitting(false);
  };

  const modeDesc = mode === 'monster_free'
    ? '몬스터가 사용자의 간섭 없이 자유롭게 토론합니다.'
    : '사용자의 응답에 따라 토론이 진행됩니다.';

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: (insets.bottom || 0) + 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <FocusAwareKeyboardAvoider>
          {({ animatedStyle, containerOnLayout, fieldOnLayout, onFieldFocus }) => (
            <Animated.View style={animatedStyle}>
        <View style={styles.card} onLayout={containerOnLayout}>
          {/* 헤더 */}
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>토론 방식 선택</Text>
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
              onPress={() => setTopicMode('manual')}
            >
              <Text style={[styles.segmentText, topicMode === 'manual' && styles.segmentTextSelected]}>직접 선택</Text>
            </Pressable>
            <Pressable
              style={[styles.segmentBtn, topicMode === 'random' && styles.segmentSelected]}
              onPress={() => setTopicMode('random')}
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
                      {PRESET_TOPICS.map((t) => (
                        <Pressable
                          key={t}
                          style={styles.modalItem}
                          onPress={() => { setTopic(t); setTopicModalVisible(false); }}
                        >
                          <Text style={styles.modalItemText}>{t}</Text>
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

          {/* 주장 섹션 */}
          <View style={styles.advocateRow}>
            <View style={styles.advocateCol}>
              <Text style={styles.advocateLabel}>A 주장</Text>
              <Image source={MONSTERS[0]} style={styles.monsterImg} resizeMode="contain" />
              <Text style={styles.monsterName}>마루</Text>
            </View>
            <View style={styles.advocateCol}>
              <Text style={styles.advocateLabel}>B 주장</Text>
              <Image source={MONSTERS[1]} style={styles.monsterImg} resizeMode="contain" />
              <Text style={styles.monsterName}>피카츄</Text>
            </View>
          </View>

          {/* 하단 버튼 */}
          <Pressable style={[styles.confirmBtn, submitting && { opacity: 0.6 }]} onPress={onConfirm}>
            <Text style={styles.confirmText}>{submitting ? '이동 중...' : '설정하기'}</Text>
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
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  advocateCol: {
    alignItems: 'center',
  },
  advocateLabel: {
    color: '#1F1F1F',
    fontWeight: '800',
    marginBottom: 6,
  },
  monsterImg: {
    width: 110,
    height: 110,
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
