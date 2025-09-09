import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, Pressable, ScrollView } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { useLocalSearchParams, useRouter } from 'expo-router';

export const MonsterDetailScreen: React.FC = () => {
  //const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const router = useRouter();
  //const route = useRoute<any>();
  //const params = (route?.params || {}) as Partial<RootStackParamList['MonsterDetail']>;
  const params = useLocalSearchParams<{
    idx: string;
    name: string;
    level: string;
    type: string;
    bubble: string;
    image?: string;
    wins: string;
    defeats: string;
    affection: string;
    traits: string;
    speech_style: string;
    call_name: string;
    is_repcharacter: string;
  }>();
  const monsterName = params?.name ?? '마루';
  const monsterLevel = params?.level ?? 3;
  const monsterBubble = params?.bubble ?? '오늘 하루 어떠세요?';
  const monsterImage = params?.image ?? require('../../assets/monster/blue_level_3.png');

  const [name, setName] = useState(monsterName);
  const [styleLabel, setStyleLabel] = useState('애교 많은 스타일');

  const onSave = () => {
    // TODO: persist changes
  };
  const onDelete = () => {
    // TODO: delete monster
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header close button (placeholder X) */}
        <View style={styles.headerRow}>
          <View style={{ width: 24 }} />
          <Pressable accessibilityRole="button" hitSlop={8} style={styles.closeBtn} onPress={() => router.back()}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>

        {/* Level and progress ring with monster image */}
        <Text style={styles.levelText}>{`Lv.${monsterLevel}`}</Text>
        <View style={styles.ringWrap}>
          <View style={styles.ringBase} />
          <View style={styles.ringProgress} />
          <Image source={monsterImage} style={styles.monster} resizeMode="contain" />
        </View>

        {/* Name field */}
        <Text style={styles.sectionLabel}>설정된 이름</Text>
        <View style={styles.inputRow}>
          <TextField value={name} onChangeText={setName} style={{ flex: 1 }} />
        </View>

        {/* Speech style selector (simple stub) */}
        <Text style={styles.sectionLabel}>설정된 말투</Text>
        <Pressable accessibilityRole="button" style={styles.selectField}>
          <Text style={styles.selectText}>{styleLabel}</Text>
          <Text style={styles.dropdownCaret}>▾</Text>
        </Pressable>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCol}>
            <View style={styles.statIconRow}>
              <Text style={styles.statIcon}>📅</Text>
              <Text style={styles.statLabel}>함께한 시간</Text>
            </View>
            <Text style={styles.statValue}>20일 4시간</Text>
          </View>
          <View style={styles.statCol}>
            <View style={styles.statIconRow}>
              <Text style={styles.statIcon}>💬</Text>
              <Text style={styles.statLabel}>주고받은 대화 수</Text>
            </View>
            <Text style={styles.statValue}>276개</Text>
          </View>
        </View>
        <View style={[styles.statsRow, { marginTop: 12 }]}>
          <View style={styles.statCol}>
            <View style={styles.statIconRow}>
              <Text style={styles.statWarn}>!</Text>
              <Text style={styles.statLabel}>토론 전적</Text>
            </View>
            <Text style={styles.statValue}>10승 5패</Text>
          </View>
          <View style={styles.statCol} />
        </View>

        {/* Actions */}
        <View style={styles.actionsRow}>
          <Pressable accessibilityRole="button" style={styles.deleteBtn} onPress={onDelete}>
            <Text style={styles.deleteText}>몬스터 삭제</Text>
          </Pressable>
          <GradientButton title="저장" onPress={onSave} style={{ flex: 1, marginLeft: 12 }} />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const RING_SIZE = 220;
const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  headerRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  closeText: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  levelText: {
    alignSelf: 'flex-start',
    marginLeft: 8,
    color: colors.textPrimary,
    fontWeight: '800',
    fontSize: 20,
    marginBottom: 8,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  ringBase: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 14,
    borderColor: 'rgba(255,255,255,0.20)',
  },
  ringProgress: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#66D36E',
    borderBottomColor: 'transparent',
    borderWidth: 14,
    transform: [{ rotate: '45deg' }],
  },
  monster: {
    width: RING_SIZE * 0.6,
    height: RING_SIZE * 0.6,
  },
  sectionLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 8,
    marginBottom: 6,
  },
  inputRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectField: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  selectText: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  dropdownCaret: {
    color: colors.textSecondary,
    fontSize: 16,
  },
  statsRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  statCol: {
    flex: 1,
  },
  statIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  statIcon: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  statWarn: {
    width: 18,
    height: 18,
    borderRadius: 9,
    textAlign: 'center',
    textAlignVertical: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    color: colors.textPrimary,
    fontWeight: '800',
    overflow: 'hidden',
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  statValue: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  actionsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 24,
  },
  deleteBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(36, 35, 51, 0.6)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  deleteText: {
    color: colors.textPrimary,
    fontWeight: '800',
  },
});