import React from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';

export type MeetingResultBoxProps = {
  visible: boolean;
  isSuccess: boolean;
  onClose?: () => void;
  onRequestChat?: () => void; // 다시 대화 요청
  onAddFriend?: () => void;   // 친구 추가
};

export const MeetingResultBox: React.FC<MeetingResultBoxProps> = ({
  visible,
  isSuccess,
  onClose,
  onRequestChat,
  onAddFriend,
}) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {/* Close (X) */}
          <Pressable onPress={onClose} style={styles.closeBtn} accessibilityRole="button">
            <Text style={styles.closeText}>✕</Text>
          </Pressable>

          {/* Title */}
          <Text style={styles.title}>
            {isSuccess ? '소개팅 성공 😍' : '소개팅 실패 😅'}
          </Text>
          <Text style={styles.subtitle}>
            서로의 호감도가 75% 이상{isSuccess ? '이에요.' : '이어야 해요.'}
          </Text>

          {/* Buttons
          <View style={[styles.btnRow, !isSuccess && { justifyContent: 'center' }]}>            
            <Pressable onPress={onRequestChat} style={[styles.btn, styles.primaryBtn]} accessibilityRole="button">
              <Text style={styles.primaryText}>다시 대화 요청</Text>
            </Pressable>
            {isSuccess && (
              <Pressable onPress={onAddFriend} style={[styles.btn, styles.secondaryBtn]} accessibilityRole="button">
                <Text style={styles.secondaryText}>친구 추가</Text>
              </Pressable>
            )}
          </View> */}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    width: '85%',
    borderRadius: 16,
    backgroundColor: '#ffffff',
    paddingTop: 18,
    paddingBottom: 20,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  closeBtn: {
    position: 'absolute',
    right: 8,
    top: 8,
    padding: 8,
    borderRadius: 20,
  },
  closeText: { fontSize: 16, color: '#6B7280', fontWeight: '900' },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#111827',
    alignSelf: 'center',
    marginTop: 4,
  },
  subtitle: {
    alignSelf: 'center',
    marginTop: 8,
    color: '#6B7280',
    fontWeight: '800',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    alignSelf: 'center',
  },
  btn: {
    minWidth: 120,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  primaryBtn: {
    backgroundColor: '#EDF2FF',
    borderColor: '#D6DFFF',
  },
  primaryText: { color: '#374151', fontWeight: '900' },
  secondaryBtn: {
    backgroundColor: '#EEF2FF',
    borderColor: 'rgba(0,0,0,0.08)',
  },
  secondaryText: { color: '#374151', fontWeight: '900' },
});