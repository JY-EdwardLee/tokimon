import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text, Switch, Alert } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUserData, UserData } from '../utils/authStorage';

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
  const [userData, setUserData] = useState<UserData | null>(null);

  // Optional: reference a base monster row (monsters.idx)
  const [baseMonsterIdx, setBaseMonsterIdx] = useState<string>('1');

  const router = useRouter();

  // Generate user-specific storage keys
  const getUserStorageKeys = (userId: number) => ({
    USER_MONSTERS_KEY: `user_monsters_v1_user_${userId}`,
    JUST_CREATED_KEY: `user_monsters_just_created_user_${userId}`,
  });

  // Load user data from authStorage
  useEffect(() => {
    (async () => {
      try {
        const storedUserData = await getUserData();
        if (storedUserData) {
          setUserData(storedUserData);
        }
      } catch {}
    })();
  }, []);

  const handleCreate = async () => {
    // Check if user data is available
    if (!userData?.userId) {
      Alert.alert('오류', '사용자 정보를 불러올 수 없습니다. 다시 로그인해 주세요.');
      return;
    }

    console.log('Creating monster for user:', userData.userId);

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

    console.log('Monster payload:', payload);

    // Persist to user-specific AsyncStorage so MonsterHome can render it before the ghost page
    try {
      const { USER_MONSTERS_KEY, JUST_CREATED_KEY } = getUserStorageKeys(userData.userId);
      console.log('Storage keys:', { USER_MONSTERS_KEY, JUST_CREATED_KEY });
      
      const raw = await AsyncStorage.getItem(USER_MONSTERS_KEY);
      const list: any[] = raw ? JSON.parse(raw) : [];
      console.log('Existing monsters:', list.length);
      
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
      
      console.log('New monster:', newMonster);
      
      const next = [...list, newMonster];
      await AsyncStorage.setItem(USER_MONSTERS_KEY, JSON.stringify(next));
      console.log('Monster saved successfully, total monsters:', next.length);
      
      // mark that a new monster was just created so Home can auto-snap once
      await AsyncStorage.setItem(JUST_CREATED_KEY, '1');
      console.log('Just created flag set');
      
      Alert.alert('성공', '몬스터가 생성되었습니다!', [
        { text: '확인', onPress: () => router.replace('/home') }
      ]);
    } catch (e) {
      // If persist fails, still navigate but log for debugging
      console.error('Failed to persist new monster:', e);
      Alert.alert('오류', '몬스터 생성 중 문제가 발생했습니다.');
    }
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
          style={{ height: 100, textAlignVertical: 'top' }}
        />

        <GradientButton title="Create" onPress={handleCreate} style={{ marginTop: 20 }} />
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
          style={{ marginTop: 8 }}
        />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { marginTop: 10, marginBottom: 10 },
  title: { color: colors.textPrimary, fontSize: 22, fontFamily: 'Poppins_600SemiBold', textAlign: 'center'},
  label: { color: colors.textSecondary, marginTop: 10, marginBottom: 4, fontSize: 12, fontFamily: 'Poppins_400Regular', textAlign: 'center' },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
});
