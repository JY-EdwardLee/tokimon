import React, { useState } from 'react';
import { View, Text, Modal, Pressable, StyleSheet } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { ms } from '../utils/scale';

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelectDate: (date: string) => void;
};

export const ChatHistoryCalendarModal: React.FC<Props> = ({
  visible,
  onClose,
  onSelectDate,
}) => {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalContainer}>
        <View style={styles.modalBox}>
          <Text style={styles.title}>날짜 선택</Text>
          <Calendar
            onDayPress={(day) => {
              setSelected(day.dateString);
              onSelectDate(day.dateString);
              onClose();
            }}
            markedDates={
              selected
                ? { [selected]: { selected: true, selectedColor: '#93C5FD' } }
                : {}
            }
            theme={{
              selectedDayBackgroundColor: '#93C5FD',
              todayTextColor: '#2563EB',
              arrowColor: '#2563EB',
            }}
          />
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Text style={{ color: '#111' }}>닫기</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBox: {
    width: '90%',
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
  },
  title: { fontWeight: '600', fontSize: ms(16), marginBottom: ms(10) },
  closeBtn: {
    marginTop: 12,
    padding: 10,
    backgroundColor: '#E5E7EB',
    borderRadius: 8,
    alignItems: 'center',
  },
});
