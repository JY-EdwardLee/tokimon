import React from 'react';
import { Modal, View, Text, StyleSheet, Pressable, Image, FlatList, ViewToken, useWindowDimensions, TouchableWithoutFeedback } from 'react-native';
import { resolveMonsterImage } from '../utils/monsterImages';

// 이 모달은 API에서 받은 몬스터 데이터만 렌더링합니다.

export type MonsterItem = {
  id: number;
  name: string;
  type?: number;
  level?: number;
  imageUrl?: string | null;
};

export type MonsterSelectModalProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  items: MonsterItem[];
  selectedId?: number;
  onSelectId: (id: number) => void;
};

export const MonsterSelectModal: React.FC<MonsterSelectModalProps> = ({
  visible,
  onClose,
  title = '몬스터 선택',
  items,
  selectedId,
  onSelectId,
}) => {
  const { width } = useWindowDimensions();
  const listRef = React.useRef<FlatList<any>>(null);
  const initialIndex = React.useMemo(() => {
    if (selectedId != null) {
      const idx = items.findIndex(i => i.id === selectedId);
      return Math.max(0, idx);
    }
    return 0;
  }, [items, selectedId]);
  const [index, setIndex] = React.useState(initialIndex);
  // Measure available width between arrows for precise centering
  const [rowWidth, setRowWidth] = React.useState<number>(Math.floor(width * 0.92));
  // 화살표 영역은 고정폭으로 계산(제스처 안정화 목적)
  const ARROW_AREA = 44; // 버튼 36 + 좌/우 여유폭
  const H_GAP = 12; // 좌우 여백 합
  const listAvailable = Math.max(0, Math.round(rowWidth - (ARROW_AREA * 2) - H_GAP));
  const itemWidth = listAvailable; // 한 화면에 정확히 1개 아이템

  // 성능: 아이템 렌더 메모이제이션
  const renderItem = React.useCallback(({ item }: { item: MonsterItem }) => (
    <View style={[styles.slide, { width: itemWidth }]}> 
      <Image
        source={resolveMonsterImage({ type: item.type, level: item.level, imageUrl: item.imageUrl })}
        style={styles.bigThumb}
        resizeMode="contain"
        fadeDuration={0 as any}
        resizeMethod="scale"
      />
      <Text style={styles.itemTitle}>{item.name}</Text>
    </View>
  ), [itemWidth]);

  React.useEffect(() => {
    // selected가 바뀌면 페이지도 동기화
    let idx = 0;
    if (selectedId != null) {
      const found = items.findIndex(i => i.id === selectedId);
      idx = Math.max(0, found);
    }
    setIndex(idx);
    if (listRef.current && listAvailable > 0) {
      try {
        listRef.current.scrollToIndex({ index: idx, animated: false, viewPosition: 0.5 });
      } catch {}
    }
  }, [selectedId, items, visible, listAvailable]);

  // 인덱스 업데이트는 onMomentumScrollEnd에서만 수행 (플랫폼별 viewability 충돌 회피)

  const goPrev = () => {
    const next = Math.max(0, index - 1);
    if (next !== index) listRef.current?.scrollToIndex({ index: next, animated: true });
  };
  const goNext = () => {
    const next = Math.min(Math.max(0, items.length - 1), index + 1);
    if (next !== index) listRef.current?.scrollToIndex({ index: next, animated: true });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      presentationStyle="overFullScreen"
    >
      <View style={styles.overlayRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <TouchableWithoutFeedback onPress={() => { /* swallow taps inside sheet */ }}>
          <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable hitSlop={8} onPress={onClose}>
              <Text style={{ fontSize: 18 }}>✕</Text>
            </Pressable>
          </View>

          {/* 캐러셀: 한 페이지에 한 몬스터 */}
          <View
            style={styles.carouselWrap}
            onLayout={(e) => {
              const w = Math.round(e.nativeEvent.layout.width);
              setRowWidth(w);
              // 레이아웃 직후 강제 중앙 정렬
              setTimeout(() => {
                try { listRef.current?.scrollToIndex({ index, animated: false, viewPosition: 0.5 }); } catch {}
              }, 0);
            }}
          >
            <Pressable
              style={[styles.arrowBtn, { marginRight: 6 }]}
              hitSlop={8}
              onPress={goPrev}
            >
              <Text style={styles.arrowText}>‹</Text>
            </Pressable>
            {listAvailable > 0 ? (
              <FlatList
                key={`carousel-${itemWidth}`}
                ref={listRef}
                horizontal
                // 중앙 정렬 스냅
                snapToInterval={itemWidth}
                snapToAlignment="center"
                disableIntervalMomentum
                decelerationRate="fast"
                scrollEnabled
                scrollEventThrottle={16}
                // 다음 페이지를 미리 렌더해 2번째 스와이프 끊김 완화
                windowSize={3}
                maxToRenderPerBatch={3}
                initialNumToRender={3}
                removeClippedSubviews={false}
                showsHorizontalScrollIndicator={false}
                data={items}
                keyExtractor={(it) => String(it.id)}
                initialScrollIndex={initialIndex}
                onScrollToIndexFailed={({ index: failIndex }) => {
                  // 레이아웃 준비 이후 재시도
                  setTimeout(() => {
                    listRef.current?.scrollToIndex({ index: failIndex, animated: true });
                  }, 50);
                }}
                onMomentumScrollEnd={({ nativeEvent }) => {
                  const current = Math.round(nativeEvent.contentOffset.x / itemWidth);
                  if (current !== index) setIndex(current);
                }}
                style={{ width: listAvailable }}
                bounces={false}
                overScrollMode="never"
                scrollsToTop={false}
                getItemLayout={(_, i) => ({ length: itemWidth, offset: itemWidth * i, index: i })}
                contentContainerStyle={styles.carouselContent}
                renderItem={renderItem}
              />
            ) : (
              <View style={{ width: 1, height: 1 }} />
            )}
            <Pressable
              style={[styles.arrowBtn, { marginLeft: 6 }]}
              hitSlop={8}
              onPress={goNext}
            >
              <Text style={styles.arrowText}>›</Text>
            </Pressable>
          </View>

          {/* 인디케이터 점 */}
          <View style={styles.dotsRow}>
            {items.map((_: MonsterItem, i: number) => (
              <View key={`dot-${i}`} style={[styles.dot, i === index && styles.dotActive]} />
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable style={[styles.action, { flex: 1, backgroundColor: '#fff' }]} onPress={onClose}>
              <Text style={[styles.actionText, { color: '#1F1F1F' }]}>닫기</Text>
            </Pressable>
            <Pressable
              style={[styles.action, { flex: 1, backgroundColor: '#111827' }]}
              onPress={() => { const picked = items[index]; if (picked) onSelectId(picked.id); }}
            >
              <Text style={[styles.actionText, { color: '#fff' }]}>선택</Text>
            </Pressable>
          </View>
          </View>
        </TouchableWithoutFeedback>
      </View>
    </Modal>
  );
};


const styles = StyleSheet.create({
  overlayRoot: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  sheet: {
    width: '92%',
    maxWidth: 560,
    alignSelf: 'center',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1F1F1F',
  },
  item: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  itemSelected: {
    backgroundColor: '#F4F6FF',
    borderColor: '#D9E2FF',
  },
  thumb: {
    width: 80,
    height: 80,
  },
  itemLabel: {
    marginTop: 6,
    fontSize: 10,
    color: '#4A5568',
  },
  // Carousel styles
  carouselWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 6,
  },
  arrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  arrowText: {
    fontSize: 20,
    color: '#111827',
    fontWeight: '900',
    marginTop: -2,
  },
  carouselContent: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigThumb: {
    width: 160,
    height: 160,
  },
  itemTitle: {
    marginTop: 8,
    fontSize: 12,
    color: '#4A5568',
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  dotsRow: {
    flexDirection: 'row',
    alignSelf: 'center',
    gap: 6,
    marginTop: 8,
    marginBottom: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.15)',
  },
  dotActive: {
    width: 16,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  action: {
    marginTop: 8,
    backgroundColor: '#F2F3F7',
    borderRadius: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  actionText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1F1F1F',
  },
});
