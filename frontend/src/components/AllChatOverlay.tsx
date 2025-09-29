import React from 'react';
import { Modal, View, StyleSheet, Pressable, Text, ScrollView } from 'react-native';
import { Bubble } from './Bubble';

export type ChatSide = 'left' | 'right';
export type ChatMessage = { id: string; text: string; side: ChatSide };

export type AllChatOverlayProps = {
  visible: boolean;
  messages: ChatMessage[];
  onClose?: () => void;
  title?: string;
};

export const AllChatOverlay: React.FC<AllChatOverlayProps> = ({ visible, messages, onClose, title = '전체 대화' }) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>{title}</Text>
            <Pressable hitSlop={8} onPress={onClose}>
              <Text style={{ fontSize: 18 }}>✕</Text>
            </Pressable>
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={true}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {messages.map((m) => (
              <Bubble key={m.id} text={m.text} side={m.side} color={m.side === 'left' ? '#E5E7EB' : '#FFFFFF'} style={{ marginBottom: 10 }} />
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.25)',
    padding: 12,
    justifyContent: 'flex-start',
  },
  card: {
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    overflow: 'hidden',
    maxHeight: '88%',
    alignSelf: 'stretch',
    width: '100%',
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  headerTitle: {
    fontWeight: '900',
    color: '#111827',
    fontSize: 14,
  },
  scroll: {
    maxHeight: 480,
  },
  content: {
    paddingHorizontal: 12,
    paddingBottom: 16,
  },
});
