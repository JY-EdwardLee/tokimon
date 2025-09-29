import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text, Switch, Alert, TouchableOpacity } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useRouter } from 'expo-router';
import { getUserData, UserData } from '../utils/authStorage';
import { createMonster } from '../services/monsters';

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
  // 말투 라벨 매핑: 0:'덤덤이', 1:'활발이', 2:'띠껍이', 3:'소심이'
  const SPEECH_STYLE_MAP: Record<number, string> = {
    0: '덤덤이',
    1: '활발이',
    2: '띠껍이',
    3: '소심이',
  };
  const SPEECH_STYLE_CODE: Record<string, number> = Object.fromEntries(
    Object.entries(SPEECH_STYLE_MAP).map(([k, v]) => [v, Number(k)])
  ) as Record<string, number>;
  // 선택은 라벨로 저장
  const [speechStyleLabel, setSpeechStyleLabel] = useState<string>(SPEECH_STYLE_MAP[0]);
  const [trait, setTrait] = useState('');
  const [userData, setUserData] = useState<UserData | null>(null);

  // Optional: reference a base monster row (monsters.idx)
  const [baseMonsterIdx, setBaseMonsterIdx] = useState<string>('1');

  const router = useRouter();

  // 로컬 저장소 사용 안 함: 서버 데이터만 사용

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
      speechStyle: SPEECH_STYLE_CODE[speechStyleLabel] ?? 0,
      trait: traitsLimited,
    };

    console.log('Monster payload:', payload);

    // 우선 서버에 생성 요청 (성공 여부만 확인하여 네비게이션)
    try {
      const apiResp = await createMonster({
        monsterName: payload.monsterName,
        callName: payload.callName,
        speechStyle: payload.speechStyle,
        trait: payload.trait,
      });
      if (apiResp?.success) {
        Alert.alert('성공', '몬스터가 생성되었습니다!', [
          { text: '확인', onPress: () => router.replace('/home') }
        ]);
        return;
      }
      Alert.alert('실패', apiResp?.message || '몬스터 생성에 실패했습니다.');
    } catch (e: any) {
      const msg = e?.message || '네트워크 오류로 생성에 실패했습니다.';
      Alert.alert('오류', msg);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>몬스터 생성</Text>
      </View>
      <View style={styles.card}>

        {/* monsterName */}
        <Text style={styles.label}>제 이름을 지어주세요</Text>
        <TextField value={monsterName} onChangeText={setMonsterName} />

        {/* callName */}
        <Text style={styles.label}>제가 뭐라고 불러드릴까요?</Text>
        <TextField  value={callName} onChangeText={setCallName} />

        {/* speechStyle (label selection) */}
        <Text style={styles.label}>어떤 말투로 말할까요?</Text>
        <View style={styles.chipsContainer}>
          {Object.values(SPEECH_STYLE_MAP).map((label) => {
            const selected = speechStyleLabel === label;
            return (
              <TouchableOpacity
                key={label}
                style={[styles.chip, selected && styles.chipSelected]}
                onPress={() => setSpeechStyleLabel(label)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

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
  header: { marginTop: 10, marginBottom: 20 },
  title: { color: colors.textPrimary, fontSize: 22, fontWeight: '700', fontFamily: 'Poppins', textAlign: 'center'},
  label: { color: colors.textSecondary, marginTop: 15, marginBottom: 9, fontSize: 12, fontFamily: 'Poppins_400Regular', textAlign: 'center' },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.04)',
    marginHorizontal: 4,
    marginVertical: 4,
  },
  chipSelected: {
    backgroundColor: '#6C63FF33',
    borderColor: '#6C63FF',
  },
  chipText: {
    color: colors.textSecondary,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
  },
  chipTextSelected: {
    color: colors.textPrimary,
    fontFamily: 'Poppins_600SemiBold',
  },
});
