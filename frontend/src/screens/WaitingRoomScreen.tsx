import React from 'react';
import { View, Text, StyleSheet, Pressable, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MainScreenContainer } from '../components/MainScreenContainer';
import { getBackgroundColors } from '../components/BackgroundColor';
import { MonsterSelectModal, MonsterKey, monsterImageByKey } from '../components/MonsterSelectModal';
import { useRouter } from 'expo-router';

export const WaitingRoomScreen: React.FC = () => {
  const router = useRouter();
  const [monsterKey, setMonsterKey] = React.useState<MonsterKey>('egg');
  const [modalVisible, setModalVisible] = React.useState(false);

  React.useEffect(() => {
    console.log('[WaitingRoom] current monsterKey =', monsterKey);
  }, [monsterKey]);

  React.useEffect(() => {
    console.log('[WaitingRoom] mounted');
    return () => console.log('[WaitingRoom] unmounted');
  }, []);

  return (
    <MainScreenContainer colors={getBackgroundColors('waitingRoom')}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* 헤더 */}
        <View style={styles.header}>
          <Text style={styles.title}>대기방</Text>
          <Text style={styles.subtitle}>몬스터를 선택하고 준비하세요</Text>
        </View>

        {/* 디버그: 모달 상태 표시 및 테스트 버튼 */}
        <View style={{ paddingHorizontal: 20, paddingTop: 6 }}>
          <Text style={{ color: '#6B7280', fontSize: 12 }}>modalVisible: {String(modalVisible)}</Text>
          <Pressable
            style={[styles.changeBtn, { marginTop: 6 }]}
            onPress={() => {
              console.log('[WaitingRoom] test open modal pressed');
              setModalVisible(true);
            }}
          >
            <Text style={styles.changeBtnText}>테스트 모달 열기</Text>
          </Pressable>
        </View>

        {/* 현재 선택된 몬스터 미리보기 */}
        <View style={styles.previewCard}>
          <Image source={monsterImageByKey(monsterKey)} style={styles.previewImage} resizeMode="contain" />
          <Text style={styles.previewLabel}>현재 몬스터</Text>
          <Text style={styles.previewName}>{monsterKey.replace(/_/g, ' ')}</Text>

          <Pressable
            style={styles.changeBtn}
            accessibilityLabel="몬스터 변경 버튼"
            onPress={() => {
              console.log('[WaitingRoom] change button pressed');
              setModalVisible(true);
            }}
          >
            <Text style={styles.changeBtnText}>몬스터 변경</Text>
          </Pressable>
        </View>

        {/* 액션 영역 (준비/나가기) */}
        <View style={styles.actionRow}>
          <Pressable style={[styles.actionBtn, styles.secondary]} onPress={() => { /* TODO: 나가기 */ }}>
            <Text style={[styles.actionText, styles.secondaryText]}>나가기</Text>
          </Pressable>
          <Pressable
            style={[styles.actionBtn, styles.primary]}
            onPress={() => {
              // 호스트가 대화 시작을 누르면 채팅방으로 이동
              router.push('/(stack)/meeting-room');
            }}
          >
            <Text style={[styles.actionText, styles.primaryText]}>대화 시작</Text>
          </Pressable>
        </View>

        {/* 몬스터 선택 모달 */}
        <MonsterSelectModal
          visible={modalVisible}
          selected={monsterKey}
          onClose={() => {
            console.log('[WaitingRoom] modal onClose');
            setModalVisible(false);
          }}
          onSelect={(key) => {
            console.log('[WaitingRoom] onSelect called with', key);
            setMonsterKey(key);
            setModalVisible(false);
          }}
          title="몬스터 선택"
        />
      </SafeAreaView>
    </MainScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  title: {
    color: '#2F2F2F',
    fontSize: 28,
    fontWeight: '900',
  },
  subtitle: {
    marginTop: 4,
    color: '#4A5568',
  },
  previewCard: {
    marginTop: 16,
    marginHorizontal: 20,
    backgroundColor: 'white',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    padding: 16,
    alignItems: 'center',
  },
  previewImage: {
    width: 200,
    height: 200,
  },
  previewLabel: {
    marginTop: 8,
    color: '#4A5568',
    fontSize: 12,
    fontWeight: '700',
  },
  previewName: {
    marginTop: 2,
    color: '#1F1F1F',
    fontSize: 16,
    fontWeight: '900',
  },
  changeBtn: {
    marginTop: 10,
    backgroundColor: '#F2F3F7',
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  changeBtnText: {
    color: '#1F1F1F',
    fontWeight: '800',
    fontSize: 14,
  },
  actionRow: {
    marginTop: 18,
    paddingHorizontal: 20,
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: '#111827',
  },
  primaryText: {
    color: 'white',
  },
  secondary: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)'
  },
  secondaryText: {
    color: '#1F1F1F',
  },
  actionText: {
    fontWeight: '800',
    fontSize: 16,
  }
});
