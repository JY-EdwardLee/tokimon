import React from 'react';
import { Modal, Pressable, View, Text, StyleSheet } from 'react-native';

export type RoomStatus = '모집중' | '진행중';
export type RoomInfo = {
  id: string;
  title: string;
  category: string; // 토론방, 소개팅, 주인 뒷담화 등
  status: RoomStatus;
  description: string;
  thumb?: any;
};

type Props = {
  visible: boolean;
  room: RoomInfo | null;
  onClose: () => void;
  onEnter: (room: RoomInfo) => void;
  bottomInset?: number;
  hostChoice?: '부먹' | '찍먹' | '여자' | '남자';
};

export const RoomDetailModal: React.FC<Props> = ({ visible, room, onClose, onEnter, bottomInset = 0, hostChoice }) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalSheet} onPress={() => { /* swallow */ }}>
          {/* 헤더 영역: 상태 배지 + 카테고리 + 닫기 */}
          <View style={styles.modalHeader}>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              {room ? (
                <View style={[styles.badge, { backgroundColor: room.status === '모집중' ? '#3B82F6' : '#EF4444' }]}>
                  <Text style={styles.badgeText}>{room.status}</Text>
                </View>
              ) : null}
              {room ? (
                <View style={[styles.badge, { backgroundColor: '#BCC8E6' }]}>
                  <Text style={[styles.badgeText, { color: '#1F1F1F' }]}>{room.category}</Text>
                </View>
              ) : null}
            </View>
            <Pressable hitSlop={8} onPress={onClose}>
              <Text style={{ fontSize: 18, color: '#1F1F1F' }}>✕</Text>
            </Pressable>
          </View>

          {/* 제목 */}
          <Text style={styles.modalTitle} numberOfLines={1}>{room?.title ?? ''}</Text>

          {/* 카테고리별 본문 */}
          {room && (
            <View style={styles.modalBody}>
              {/* 두 개의 선택 박스: 상단 작은 라벨, 선택된 박스 중앙에 '상대' 표시 */}
              {(room.category === '토론방' || room.category === '소개팅') && (
                <View style={styles.choiceRow}>
                  {(() => {
                    const options = room.category === '토론방' ? ['부먹','찍먹'] as const : ['여자','남자'] as const;
                    const selected = hostChoice ?? options[0];
                    return options.map((opt) => (
                      <View key={opt} style={[styles.choiceBox, selected === opt && styles.choiceEmph]}>
                        <Text style={styles.choiceLabel}>{opt}</Text>
                        {selected === opt ? <Text style={styles.choiceValue}>상대</Text> : null}
                      </View>
                    ));
                  })()}
                </View>
              )}

              {/* 설명 영역 */}
              <View style={styles.textArea}>
                <Text style={styles.textAreaText}>{room.description || '설명'}</Text>
              </View>
            </View>
          )}

          {/* 입장하기 */}
          <Pressable style={styles.enterBtn} onPress={() => room && onEnter(room)}>
            <Text style={styles.enterText}>입장하기</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSheet: {
    alignSelf: 'center',
    width: '90%',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '700',
  },
  modalTitle: {
    color: '#1F1F1F',
    fontSize: 20,
    fontWeight: '900',
  },
  modalBody: {
    gap: 12,
  },
  choiceRow: {
    flexDirection: 'row',
    gap: 8,
  },
  choiceBox: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceEmph: {
    backgroundColor: '#F4F6FF',
    borderColor: '#D9E2FF',
  },
  choiceLabel: {
    color: '#4A5568',
    fontWeight: '700',
    fontSize: 12,
    position: 'absolute',
    top: 8,
    left: 10,
  },
  choiceValue: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 16,
  },
  textArea: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 12,
    padding: 12,
  },
  textAreaText: {
    color: '#4A5568',
    fontSize: 12,
    lineHeight: 18,
  },
  enterBtn: {
    marginTop: 6,
    backgroundColor: '#F2F3F7',
    borderRadius: 12,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  enterText: {
    color: '#1F1F1F',
    fontWeight: '800',
    fontSize: 16,
  },
});
