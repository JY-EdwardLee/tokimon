import React, { useState } from 'react';
import { View, StyleSheet, Text, Switch, Alert } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ERD-aligned client-side types (simplified)
export interface Monster {
  idx?: number; // DB bigint -> number in client
  type: number; // 몬스터 타입
  level: number; // 진화 단계
  imageUrl?: string; // s3 url (optional at setup time)
}

export interface UserMonster {
  idx?: number; // 고유 인덱스 (생성 시 서버에서 부여)
  users_idx?: number; // 로그인 사용자 ID (서버에서 주입/해결)
  mosters_idx?: number; // ERD 표기 그대로 사용 (원본 몬스터 참조)
  monsterName: string; // 몬스터 이름
  speechStyle: number; // 챗봇 말투 (코드값)
  callName: string; // 사용자가 부를 호칭
  isRepcharacter: boolean; // 대표 캐릭터 여부
  type: number; // 몬스터 타입 (중복 보관)
  level: number; // 몬스터 진화 단계 (중복 보관)
  affection: number; // 애정도
  trait: string; // 특성 (200자 제한 권장)
  wins?: number; // 승리 횟수
  defeats?: number; // 패배 횟수
  is_deleted?: boolean;
  deleted_at?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserMonsterCreatePayload {
  monsterName: string; // 몬스터 이름
  callName: string; // 사용자가 부를 호칭
  speechStyle: number; // 챗봇 말투 코드
  trait: string; // 특성 (최대 200자)
}

export const MonsterSetupScreen: React.FC = () => {
  // Required fields per ERD
  const [monsterName, setMonsterName] = useState('');
  const [callName, setCallName] = useState('');
  const [speechStyle, setSpeechStyle] = useState<string>('0'); // store as string input, convert to number
  const [trait, setTrait] = useState('');

  // Optional: reference a base monster row (monsters.idx)
  const [baseMonsterIdx, setBaseMonsterIdx] = useState<string>('1');

  const router = useRouter();
  const USER_MONSTERS_KEY = 'user_monsters_v1';
  const JUST_CREATED_KEY = 'user_monsters_just_created';

  const handleCreate = async () => {
    // Basic validation
    if (!monsterName.trim()) {
      Alert.alert('이름 입력', '몬스터 이름을 입력해 주세요.');
      return;
    }
    if (!callName.trim()) {
      Alert.alert('호칭 입력', '사용자 호칭을 입력해 주세요.');
      return;
    }

    // Enforce 200-char limit on trait
    const traitsLimited = trait.trim().slice(0, 200);

    // Build ERD-compliant payload
    const payload: UserMonsterCreatePayload = {
      monsterName: monsterName.trim(),
      callName: callName.trim(),
      speechStyle: Number.isNaN(parseInt(speechStyle, 10)) ? 0 : parseInt(speechStyle, 10),
      trait: traitsLimited,
    };

    // Persist to AsyncStorage so MonsterHome can render it before the ghost page
    try {
      const raw = await AsyncStorage.getItem(USER_MONSTERS_KEY);
      const list: any[] = raw ? JSON.parse(raw) : [];
      const newMonster = {
        // StoredMonster shape
        userMonsterId: Date.now(),
        monsterName: payload.monsterName,
        level: 0,
        bubble: '나 키워..',
        image_key: 'egg' as const,
        imageUrl: undefined as string | undefined,
        isRepcharacter: false,
        // keep some optional metadata for future if needed (not used by Home)
        speechStyle: payload.speechStyle,
        callName: payload.callName,
        trait: payload.trait,
        createdAt: new Date().toISOString(),
      };
      const next = [...list, newMonster];
      await AsyncStorage.setItem(USER_MONSTERS_KEY, JSON.stringify(next));
      // mark that a new monster was just created so Home can auto-snap once
      await AsyncStorage.setItem(JUST_CREATED_KEY, '1');
    } catch (e) {
      // If persist fails, still navigate but log for debugging
      console.warn('Failed to persist new monster:', e);
    }

    //navigation.navigate('MonsterHome');
    router.replace('/home')
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>Create your own monster!</Text>
      </View>
      <View style={styles.card}>

        {/* monsterName */}
        <Text style={styles.label}>제 이름을 지어주세요</Text>
        <TextField value={monsterName} onChangeText={setMonsterName} />

        {/* callName */}
        <Text style={styles.label}>제가 뭐라고 불러드릴까요?</Text>
        <TextField  value={callName} onChangeText={setCallName} />

        {/* speechStyle (numeric code) */}
        <Text style={styles.label}>어떤 말투로 말할까요?</Text>
        <TextField
          placeholder="예: 0"
          value={speechStyle}
          onChangeText={setSpeechStyle}
          keyboardType="number-pad"
        />

        {/* trait */}
        <Text style={styles.label}>제가 어떤 특성을 가졌으면 하나요?</Text>
        <TextField
          value={trait}
          onChangeText={(t) => setTrait(t.slice(0, 200))}
          multiline
          numberOfLines={3}
          style={{ height: 130, textAlignVertical: 'top' }}
        />

        <GradientButton title="Create" onPress={handleCreate} style={{ marginTop: 28 }} />
        {/* Gray gradient Back button */}
        <GradientButton
          title="Back"
          onPress={() => {
            // Prefer going back; if no navigator stack, go home
            const r: any = router;
            if (typeof r?.canGoBack === 'function' && r.canGoBack()) {
              return router.back();
            }
            router.replace('/home');
          }}
          gradientColors={['#8baaaa', '#ae8b9c']}
          style={{ marginTop: 12 }}
        />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { marginTop: 20, marginBottom: 16 },
  title: { color: colors.textPrimary, fontSize: 25, fontFamily: 'Poppins_600SemiBold', textAlign: 'center'},
  label: { color: colors.textSecondary, marginTop: 15, marginBottom: 6, fontSize: 13, fontFamily: 'Poppins_400Regular', textAlign: 'center' },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  },
});
