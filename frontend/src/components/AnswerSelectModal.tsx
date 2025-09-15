import React from 'react';
import { Modal, View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { colors } from '../theme/colors';

export type ChoiceItem = {
  id: string;
  label: string; // e.g., 'A.'
  text: string;  // display text
};

type Props = {
  visible: boolean;
  title?: string;
  subtitle?: string;
  choices: ChoiceItem[];
  onSelect: (choice: ChoiceItem) => void;
  onClose: () => void;
};

export const AnswerSelectModal: React.FC<Props> = ({ visible, title = '답변을 선택하세요!', subtitle, choices, onSelect, onClose }) => {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        {/* capture backdrop clicks */}
      </Pressable>
      <View style={styles.sheet}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={styles.progressTrack}><View style={styles.progressThumb} /></View>
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: 8 }}>
          {choices.map((c) => (
            <Pressable key={c.id} style={styles.choiceItem} onPress={() => onSelect(c)}>
              <Text style={styles.choiceLabel}>{c.label}</Text>
              <Text style={styles.choiceText} numberOfLines={2}>{c.text}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <Pressable style={styles.closeBtn} onPress={onClose} accessibilityLabel="닫기">
          <Text style={styles.closeText}>닫기</Text>
        </Pressable>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.25)'
  },
  sheet: {
    position: 'absolute',
    left: 20,
    right: 20,
    top: 100,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    padding: 16,
    maxHeight: '70%',
  },
  header: { marginBottom: 8 },
  title: { color: '#111827', fontWeight: '900', fontSize: 18 },
  subtitle: { color: '#6B7280', marginTop: 4 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.08)', marginTop: 10 },
  progressThumb: { width: '35%', height: 6, borderRadius: 3, backgroundColor: '#9CA3AF' },
  choiceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginTop: 10,
  },
  choiceLabel: { color: '#111827', fontWeight: '800', marginRight: 10 },
  choiceText: { color: '#111827', fontWeight: '700', flex: 1 },
  closeBtn: {
    marginTop: 12,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { color: '#111827', fontWeight: '800' },
});
