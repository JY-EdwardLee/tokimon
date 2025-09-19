import React from 'react';
import { View, Text, StyleSheet, Pressable, Image, FlatList, ViewToken, useWindowDimensions, TextInput, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MonsterKey, monsterImageByKey } from '../../../src/components/MonsterSelectModal';
import { getMyMonsters, MyMonster } from '../../../src/services/monsters';

// 풀스크린 페이지로 소개팅 입장 설정(게스트)
export default function DatingJoinScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ title?: string; monKey?: string; userMonsterId?: string }>();
  const { width } = useWindowDimensions();
  // 화살표 버튼 영역을 제외한 리스트 가용 폭 계산(실측 기반)
  const [rowWidth, setRowWidth] = React.useState<number>(width);
  const [leftArrowW, setLeftArrowW] = React.useState<number>(36);
  const [rightArrowW, setRightArrowW] = React.useState<number>(36);
  const [gapLR, setGapLR] = React.useState<number>(12); // 좌우 마진 합(초깃값)
  const listAvailable = Math.max(0, Math.round(rowWidth - leftArrowW - rightArrowW - gapLR));
  const itemWidth = listAvailable; // 한 개 아이템이 화살표 사이 가용 폭을 가득 채움
  const sidePad = 0;

  // 내 몬스터 목록 (API)
  const [myMonsters, setMyMonsters] = React.useState<MyMonster[]>([]);

  const listRef = React.useRef<FlatList<MyMonster>>(null);
  const initialIndex = 0;
  const [index, setIndex] = React.useState(initialIndex);

  // API 로드: 내 몬스터 목록 불러오기
  React.useEffect(() => {
    (async () => {
      try {
        const resp = await getMyMonsters();
        const list = resp?.data ?? [];
        setMyMonsters(list);
        // 기본 인덱스: 쿼리(userMonsterId) → 대표몬 → 0
        const fromParam = params.userMonsterId ? Number(params.userMonsterId) : undefined;
        let idx = 0;
        if (fromParam) {
          const findIdx = list.findIndex(m => m.userMonsterId === fromParam);
          if (findIdx >= 0) idx = findIdx;
        } else {
          const repIdx = list.findIndex(m => m.isRepcharacter);
          if (repIdx >= 0) idx = repIdx;
        }
        setIndex(idx);
        // 스크롤 중앙 정렬
        setTimeout(() => {
          try { listRef.current?.scrollToIndex({ index: idx, animated: false, viewPosition: 0.5 }); } catch {}
        }, 0);
      } catch (e) {
        // TODO: 에러 처리 UI 필요 시 추가
      }
    })();
  }, []);

  const [nickname, setNickname] = React.useState('마루');
  const [hobby, setHobby] = React.useState('');
  const [values, setValues] = React.useState('');
  const [job, setJob] = React.useState('');
  const [age, setAge] = React.useState('');
  const [gender, setGender] = React.useState<'남' | '여'>('남');
  const toggleGender = () => setGender((g) => (g === '남' ? '여' : '남'));

  React.useEffect(() => {
    if (listRef.current && listAvailable > 0 && itemWidth > 0) {
      // 중앙 배치를 위해 viewPosition=0.5로 스크롤
      try {
        listRef.current.scrollToIndex({ index: initialIndex, animated: false, viewPosition: 0.5 });
      } catch {}
    }
  }, [listAvailable, itemWidth, sidePad]);

  const onViewableItemsChanged = React.useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems && viewableItems.length > 0 && viewableItems[0].index != null) {
      setIndex(viewableItems[0].index!);
    }
  }).current;
  const viewConfigRef = React.useRef({ viewAreaCoveragePercentThreshold: 60 });
  const snapOffsets = React.useMemo(() => myMonsters.map((_, i) => itemWidth * i), [myMonsters.length, itemWidth]);

  const goPrev = () => {
    const next = Math.max(0, index - 1);
    if (next !== index) listRef.current?.scrollToIndex({ index: next, animated: true });
  };
  const goNext = () => {
    const next = Math.min(Math.max(0, myMonsters.length - 1), index + 1);
    if (next !== index) listRef.current?.scrollToIndex({ index: next, animated: true });
  };

  const confirm = () => {
    // 선택 결과를 쿼리로 넘겨 대기방 초기 상태를 시딩
    const sel = myMonsters[index];
    const qp = new URLSearchParams({
      role: 'guest',
      category: '소개팅',
      title: params.title || '소개팅',
      userMonsterId: sel ? String(sel.userMonsterId) : '',
      pNickname: nickname,
      pHobby: hobby,
      pValues: values,
      pJob: job,
      pAge: age,
      pGender: gender,
    }).toString();
    router.replace(`/(stack)/comunity/waiting?${qp}`);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', android: undefined })} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container}>
          {/* 헤더 */}
          <View style={styles.headerRow}>
            <Pressable hitSlop={8} onPress={() => router.back()} style={{ paddingRight: 8 }}>
              <Text style={{ fontSize: 18 }}>✕</Text>
            </Pressable>
            <View style={{ flex: 1 }} />
          </View>

          <Text style={styles.caption}>소개팅 설정</Text>

          <Text style={styles.sectionTitle}>대화 할 몬스터</Text>
          <View style={styles.carouselWrap} onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
            <Pressable
              style={[styles.arrowBtn, { marginRight: 6 }]}
              hitSlop={8}
              onPress={goPrev}
              onLayout={(e) => {
                const w = e.nativeEvent.layout.width;
                setLeftArrowW(Math.round(w));
                setGapLR((prev) => Math.round(6 + 6));
              }}
            >
              <Text style={styles.arrowText}>‹</Text>
            </Pressable>
            <FlatList
              ref={listRef}
              horizontal
              snapToInterval={listAvailable}
              decelerationRate="fast"
              snapToAlignment="center"
              disableIntervalMomentum
              showsHorizontalScrollIndicator={false}
              style={{ width: listAvailable }}
              data={myMonsters}
              keyExtractor={(m) => String(m.userMonsterId)}
              initialScrollIndex={initialIndex}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={viewConfigRef.current}
              getItemLayout={(_, i) => ({ length: itemWidth, offset: itemWidth * i, index: i })}
              contentContainerStyle={styles.carouselContent}
              renderItem={({ item }) => {
                // 간단한 레벨 기반 플레이스홀더 이미지 매핑 (1~3)
                const level = Math.max(1, Math.min(3, item.level || 1));
                const key: MonsterKey = (`blue_level_${level}`) as MonsterKey;
                return (
                  <View style={[styles.slide, { width: itemWidth }]}> 
                    <Image source={monsterImageByKey(key)} style={styles.bigThumb} resizeMode="contain" />
                    <Text style={styles.monName}>{item.monsterName || '마루'} <Text style={{ color: '#F59E0B' }}>★</Text></Text>
                  </View>
                );
              }}
              ListEmptyComponent={<Text style={{ color: '#6B7280', alignSelf: 'center' }}>내 몬스터가 없습니다.</Text>}
            />
            <Pressable
              style={[styles.arrowBtn, { marginLeft: 6 }]}
              hitSlop={8}
              onPress={goNext}
              onLayout={(e) => {
                const w = e.nativeEvent.layout.width;
                setRightArrowW(Math.round(w));
                setGapLR((prev) => Math.round(6 + 6));
              }}
            >
              <Text style={styles.arrowText}>›</Text>
            </Pressable>
          </View>

          <Text style={[styles.sectionTitle, { marginTop: 10 }]}>몬스터 페르소나 설정</Text>

          <View style={styles.field}>
            <Text style={styles.label}>취미</Text>
            <TextInput
              placeholder="몬스터의 취미를 작성해주세요."
              value={hobby}
              onChangeText={setHobby}
              style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
              multiline
              numberOfLines={4}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>가치관</Text>
            <TextInput
              placeholder="몬스터가 가진 가치관을 입력해주세요"
              value={values}
              onChangeText={setValues}
              style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
              multiline
              numberOfLines={5}
            />
          </View>
          <View style={styles.row}>
            <View style={[styles.field, { flex: 1 }]}> 
              <Text style={styles.label}>직업</Text>
              <TextInput placeholder="예: 개발자" value={job} onChangeText={setJob} style={styles.input} />
            </View>
            <View style={{ width: 10 }} />
            <View style={[styles.field, { flex: 1 }]}> 
              <Text style={styles.label}>나이</Text>
              <TextInput placeholder="예: 25" value={age} onChangeText={setAge} style={styles.input} keyboardType="number-pad" />
            </View>
            <View style={{ width: 10 }} />
            <View style={[styles.field, { flex: 1 }]}> 
              <Text style={styles.label}>성별</Text>
              <Pressable
                style={styles.toggle}
                onPress={toggleGender}
                accessibilityRole="button"
                accessibilityLabel="성별 토글"
              >
                <Text style={styles.toggleText}>{gender === '남' ? '남자' : '여자'}</Text>
              </Pressable>
            </View>
          </View>

          <Pressable style={[styles.action, { backgroundColor: '#111827' }]} onPress={confirm}>
            <Text style={[styles.actionText, { color: '#fff' }]}>완료</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  caption: { color: '#9CA3AF', fontSize: 12, fontWeight: '700', marginTop: 6, marginBottom: 6 },
  sectionTitle: { marginTop: 8, color: '#111827', fontWeight: '900', fontSize: 16, alignSelf: 'center' },
  carouselWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  arrowBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  arrowText: { fontSize: 20, color: '#111827', fontWeight: '900', marginTop: -2 },
  carouselContent: { alignItems: 'center', paddingVertical: 6 },
  slide: { alignItems: 'center', justifyContent: 'center' },
  bigThumb: { width: 150, height: 150 },
  monName: { marginTop: 6, color: '#111827', fontSize: 16, fontWeight: '900' },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  field: { marginTop: 10 },
  label: { color: '#4A5568', fontWeight: '700', marginBottom: 6, fontSize: 12 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: '#111827', minHeight: 48, fontSize: 14 },
  segmentRow: { flexDirection: 'row', gap: 8 },
  segment: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: '#111827',
    borderColor: '#111827',
  },
  segmentText: { color: '#111827', fontWeight: '800' },
  segmentTextActive: { color: '#fff', fontWeight: '900' },
  toggle: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  toggleText: { color: '#111827', fontWeight: '800', fontSize: 14 },
  action: { marginTop: 16, borderRadius: 12, height: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  actionText: { fontSize: 16, fontWeight: '900' },
});
