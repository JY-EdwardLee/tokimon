import React from 'react';
import { Modal, View, Text, StyleSheet, Pressable, Image, FlatList, ViewToken, useWindowDimensions, TextInput, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { MonsterKey, monsterImageByKey } from './MonsterSelectModal';

export type DatingPersona = {
  hobby?: string;
  values?: string;
  job?: string;
  age?: string;
  gender?: string;
  nickname?: string;
};

export type DatingJoinSetupModalProps = {
  visible: boolean;
  initialMonster?: MonsterKey;
  initialPersona?: DatingPersona;
  onClose: () => void;
  onConfirm: (monster: MonsterKey, persona: DatingPersona) => void;
};

const ALL_MONSTERS: MonsterKey[] = [
  'blue_level_1','blue_level_2','blue_level_3',
  'green_level_1','green_level_2','green_level_3',
  'yellow_level_1','yellow_level_2','yellow_level_3',
  'red_level_1','red_level_2','red_level_3',
  'gray_level_1','gray_level_2','gray_level_3',
  'egg','ghost_monster',
];

export const DatingJoinSetupModal: React.FC<DatingJoinSetupModalProps> = ({
  visible,
  initialMonster = 'blue_level_3',
  initialPersona,
  onClose,
  onConfirm,
}) => {
  const keys = ALL_MONSTERS;
  const { width } = useWindowDimensions();
  const listRef = React.useRef<FlatList<MonsterKey>>(null);
  const initialIndex = Math.max(0, keys.indexOf(initialMonster));
  const [index, setIndex] = React.useState(initialIndex);
  const [persona, setPersona] = React.useState<DatingPersona>(initialPersona || {});

  React.useEffect(() => {
    if (visible) {
      const idx = Math.max(0, keys.indexOf(initialMonster));
      setIndex(idx);
      setPersona(initialPersona || {});
      listRef.current?.scrollToIndex({ index: idx, animated: false });
    }
  }, [visible, initialMonster, initialPersona]);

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

  const update = (patch: Partial<DatingPersona>) => setPersona((p) => ({ ...p, ...patch }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', android: undefined })} style={styles.backdrop}>
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable style={styles.sheet} onPress={() => { /* swallow */ }}>
            <Text style={styles.caption}>소개팅 설정(들어가는 사람)</Text>
            <Pressable hitSlop={8} onPress={onClose} style={styles.closeBtn}><Text style={{ fontSize: 18 }}>✕</Text></Pressable>

            <Text style={styles.sectionTitle}>대화 할 몬스터</Text>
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
                    <Image source={monsterImageByKey(item)} style={styles.bigThumb} resizeMode="contain" />
                    <Text style={styles.monName}>{persona.nickname || '마루'} <Text style={{ color: '#F59E0B' }}>★</Text></Text>
                  </View>
                )}
              />
              <Pressable style={styles.arrowBtn} hitSlop={8} onPress={goNext}>
                <Text style={styles.arrowText}>›</Text>
              </Pressable>
            </View>

            <Text style={[styles.sectionTitle, { marginTop: 10 }]}>몬스터 페르소나 설정</Text>

            <ScrollView contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
              <View style={styles.field}>
                <Text style={styles.label}>취미</Text>
                <TextInput placeholder="몬스터의 취미를 작성해주세요." value={persona.hobby} onChangeText={(t) => update({ hobby: t })} style={styles.input} />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>가치관</Text>
                <TextInput placeholder="몬스터가 가진 가치관을 입력해주세요" value={persona.values} onChangeText={(t) => update({ values: t })} style={styles.input} />
              </View>
              <View style={styles.row}>
                <View style={[styles.field, { flex: 1 }]}> 
                  <Text style={styles.label}>직업</Text>
                  <TextInput placeholder="예: 개발자" value={persona.job} onChangeText={(t) => update({ job: t })} style={styles.input} />
                </View>
                <View style={{ width: 10 }} />
                <View style={[styles.field, { flex: 1 }]}> 
                  <Text style={styles.label}>나이</Text>
                  <TextInput placeholder="예: 25" value={persona.age} onChangeText={(t) => update({ age: t })} style={styles.input} keyboardType="number-pad" />
                </View>
                <View style={{ width: 10 }} />
                <View style={[styles.field, { flex: 1 }]}> 
                  <Text style={styles.label}>성별</Text>
                  <TextInput placeholder="예: 여/남" value={persona.gender} onChangeText={(t) => update({ gender: t })} style={styles.input} />
                </View>
              </View>
            </ScrollView>

            <Pressable style={[styles.action, { backgroundColor: '#111827' }]} onPress={() => onConfirm(keys[index], persona)}>
              <Text style={[styles.actionText, { color: '#fff' }]}>완료</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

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
    maxHeight: '92%',
  },
  caption: { color: '#9CA3AF', fontSize: 12, fontWeight: '700' },
  closeBtn: { position: 'absolute', right: 16, top: 16 },
  sectionTitle: { marginTop: 8, color: '#111827', fontWeight: '900', fontSize: 16, alignSelf: 'center' },
  carouselWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6 },
  arrowBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  arrowText: { fontSize: 20, color: '#111827', fontWeight: '900', marginTop: -2 },
  carouselContent: { alignItems: 'center', paddingVertical: 6 },
  slide: { alignItems: 'center', justifyContent: 'center' },
  bigThumb: { width: 180, height: 180 },
  monName: { marginTop: 6, color: '#111827', fontSize: 16, fontWeight: '900' },
  row: { flexDirection: 'row' },
  field: { marginTop: 10 },
  label: { color: '#4A5568', fontWeight: '700', marginBottom: 6, fontSize: 12 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: '#111827' },
  action: { marginTop: 12, borderRadius: 12, height: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  actionText: { fontSize: 16, fontWeight: '900' },
});
