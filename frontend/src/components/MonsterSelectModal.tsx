import React from 'react';
import { Modal, View, Text, StyleSheet, Pressable, Image, FlatList, ViewToken, useWindowDimensions } from 'react-native';

export type MonsterKey =
  | 'egg'
  | 'ghost_monster'
  | 'blue_level_1' | 'blue_level_2' | 'blue_level_3'
  | 'green_level_1' | 'green_level_2' | 'green_level_3'
  | 'red_level_1' | 'red_level_2' | 'red_level_3'
  | 'yellow_level_1' | 'yellow_level_2' | 'yellow_level_3'
  | 'gray_level_1' | 'gray_level_2' | 'gray_level_3';

const monsterImages: Record<MonsterKey, any> = {
  egg: require('../../assets/monster/egg.png'),
  ghost_monster: require('../../assets/monster/ghost_monster.png'),
  blue_level_1: require('../../assets/monster/blue_level_1.png'),
  blue_level_2: require('../../assets/monster/blue_level_2.png'),
  blue_level_3: require('../../assets/monster/blue_level_3.png'),
  green_level_1: require('../../assets/monster/green_level_1.png'),
  green_level_2: require('../../assets/monster/green_level_2.png'),
  green_level_3: require('../../assets/monster/green_level_3.png'),
  red_level_1: require('../../assets/monster/red_level_1.png'),
  red_level_2: require('../../assets/monster/red_level_2.png'),
  red_level_3: require('../../assets/monster/red_level_3.png'),
  yellow_level_1: require('../../assets/monster/yellow_level_1.png'),
  yellow_level_2: require('../../assets/monster/yellow_level_2.png'),
  yellow_level_3: require('../../assets/monster/yellow_level_3.png'),
  gray_level_1: require('../../assets/monster/gray_level_1.png'),
  gray_level_2: require('../../assets/monster/gray_level_2.png'),
  gray_level_3: require('../../assets/monster/gray_level_3.png'),
};

export type MonsterSelectModalProps = {
  visible: boolean;
  onClose: () => void;
  onSelect: (key: MonsterKey) => void;
  selected?: MonsterKey;
  title?: string;
};

export const MonsterSelectModal: React.FC<MonsterSelectModalProps> = ({
  visible,
  onClose,
  onSelect,
  selected,
  title = '몬스터 선택',
}) => {
  const keys = Object.keys(monsterImages) as MonsterKey[];
  const { width } = useWindowDimensions();
  const listRef = React.useRef<FlatList<MonsterKey>>(null);
  const initialIndex = Math.max(0, selected ? keys.indexOf(selected) : 0);
  const [index, setIndex] = React.useState(initialIndex);

  React.useEffect(() => {
    // selected가 바뀌면 페이지도 동기화
    const idx = Math.max(0, selected ? keys.indexOf(selected) : 0);
    setIndex(idx);
    if (listRef.current) {
      listRef.current.scrollToIndex({ index: idx, animated: false });
    }
  }, [selected, visible]);

  const onViewableItemsChanged = React.useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems && viewableItems.length > 0 && viewableItems[0].index != null) {
      setIndex(viewableItems[0].index);
    }
  }).current;
  const viewConfigRef = React.useRef({ viewAreaCoveragePercentThreshold: 60 });

  const goPrev = () => {
    const next = Math.max(0, index - 1);
    if (next !== index) listRef.current?.scrollToIndex({ index: next, animated: true });
  };
  const goNext = () => {
    const next = Math.min(keys.length - 1, index + 1);
    if (next !== index) listRef.current?.scrollToIndex({ index: next, animated: true });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => { /* swallow */ }}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable hitSlop={8} onPress={onClose}>
              <Text style={{ fontSize: 18 }}>✕</Text>
            </Pressable>
          </View>

          {/* 캐러셀: 한 페이지에 한 몬스터 */}
          <View style={styles.carouselWrap}>
            <Pressable style={styles.arrowBtn} hitSlop={8} onPress={goPrev}>
              <Text style={styles.arrowText}>‹</Text>
            </Pressable>
            <FlatList
              ref={listRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              data={keys}
              keyExtractor={(k) => k}
              initialScrollIndex={initialIndex}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={viewConfigRef.current}
              getItemLayout={(_, i) => ({ length: width * 0.72, offset: (width * 0.72) * i, index: i })}
              contentContainerStyle={styles.carouselContent}
              renderItem={({ item }) => (
                <View style={[styles.slide, { width: width * 0.72 }]}> 
                  <Image source={monsterImages[item]} style={styles.bigThumb} resizeMode="contain" />
                  <Text style={styles.itemTitle}>{item.replace(/_/g, ' ')}</Text>
                </View>
              )}
            />
            <Pressable style={styles.arrowBtn} hitSlop={8} onPress={goNext}>
              <Text style={styles.arrowText}>›</Text>
            </Pressable>
          </View>

          {/* 인디케이터 점 */}
          <View style={styles.dotsRow}>
            {keys.map((_, i) => (
              <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable style={[styles.action, { flex: 1, backgroundColor: '#fff' }]} onPress={onClose}>
              <Text style={[styles.actionText, { color: '#1F1F1F' }]}>닫기</Text>
            </Pressable>
            <Pressable
              style={[styles.action, { flex: 1, backgroundColor: '#111827' }]}
              onPress={() => onSelect(keys[index])}
            >
              <Text style={[styles.actionText, { color: '#fff' }]}>선택</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

export const monsterImageByKey = (key: MonsterKey) => monsterImages[key];

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheet: {
    width: '92%',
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
    justifyContent: 'space-between',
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
    width: 180,
    height: 180,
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
