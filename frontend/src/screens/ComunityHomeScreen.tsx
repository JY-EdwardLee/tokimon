import React from 'react';
import { View, Text, StyleSheet, Image, Pressable, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MainScreenContainer } from '../components/MainScreenContainer';
import { Alarm } from '../components/Alarm';
import { colors } from '../theme/colors';
import { TextField } from '../components/TextField';

type RoomStatus = '모집중' | '진행중';

type RoomItem = {
  id: string;
  title: string;
  category: string;   // 토론방, 소개팅 등
  status: RoomStatus; // 모집중(파랑), 진행중(빨강)
  description: string;
  thumb?: any;        // 임시 아이콘
};

const mockRooms: RoomItem[] = [
  {
    id: '1',
    title: '부먹 vs 찍먹~~~~~',
    category: '토론방',
    status: '모집중',
    description: '설명',
    thumb: require('../../assets/icon.png'),
  },
  {
    id: '2',
    title: '소개팅 하자!',
    category: '소개팅',
    status: '진행중',
    description: '설명',
    thumb: require('../../assets/icon.png'),
  },
  {
    id: '3',
    title: '주인이 너무 싫다..',
    category: '주인 뒷담화',
    status: '진행중',
    description: '설명',
    thumb: require('../../assets/icon.png'),
  },
  {
    id: '4',
    title: '토맛토마토 vs 토마토맛토',
    category: '토론방',
    status: '모집중',
    description: '설명',
    thumb: require('../../assets/icon.png'),
  },
];

export const ComunityHomeScreen: React.FC = () => {
  const router = useRouter();

  const renderBadge = (status: RoomStatus) => {
    const isRecruiting = status === '모집중';
    return (
      <View
        style={[
          styles.badge,
          { backgroundColor: isRecruiting ? '#3B82F6' : '#EF4444' }, // 파랑/빨강
        ]}
      >
        <Text style={styles.badgeText}>{status}</Text>
      </View>
    );
  };

  const renderItem = ({ item }: { item: RoomItem }) => {
    return (
      <Pressable style={styles.card} onPress={() => { /* TODO: 상세 이동 경로 정의 시 연결 */ }}>
        <Image source={item.thumb} style={styles.thumb} />
        <View style={{ flex: 1 }}>
          <View style={styles.cardHeader}>
            {renderBadge(item.status)}
            <Text style={styles.cardCategory}>{item.category}</Text>
          </View>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.cardDesc} numberOfLines={1}>
            {item.description}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <MainScreenContainer>
      <SafeAreaView style={{ flex: 1 }}>
        {/* 상단 헤더 */}
        <View style={styles.topContainer}>
          <Text style={styles.title}>Community</Text>
          <Alarm />
        </View>

        {/* 검색/필터 바 */}
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <TextField placeholder="검색" />
          </View>
          <Pressable style={styles.iconBtn} onPress={() => { /* TODO: 필터 오픈 */ }}>
            <Text style={styles.iconTxt}>⚑</Text>
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => { /* TODO: 검색 실행 */ }}>
            <Text style={styles.iconTxt}>🔍</Text>
          </Pressable>
        </View>

        {/* 리스트 */}
        <View style={{ flex: 1 }}>
          <FlatList
            data={mockRooms}
            keyExtractor={(it) => it.id}
            renderItem={renderItem}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
            contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 12 }}
          />
        </View>

        {/* FAB: 방 생성 */}
        <Pressable
          style={styles.fab}
          onPress={() => router.push('/(stack)/comunity/create')}
        >
          <Text style={styles.fabText}>＋</Text>
        </Pressable>
      </SafeAreaView>
    </MainScreenContainer>
  );
};

const styles = StyleSheet.create({
  topContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  title: {
    color: '#7F7F7F',
    fontFamily: 'Poppins',
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 80,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  searchBox: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 50,
    height: 44,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconTxt: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  badgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '700',
  },
  cardCategory: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  cardDesc: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  fab: {
    position: 'absolute',
    bottom: 20,
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabText: {
    fontSize: 28,
    color: colors.textPrimary,
    fontWeight: '800',
  },
});