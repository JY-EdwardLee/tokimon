import React from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Alert } from 'react-native';

interface WaitingFooterProps {
  role: 'host' | 'guest';
  isDebate: boolean;
  canStart: boolean;
  joined: boolean;
  isReady: boolean;
  joinSubmitting: boolean;
  readySubmitting: boolean;
  onHostEdit: () => void;
  onHostStart: () => Promise<void> | void;
  onGuestPress: () => Promise<void> | void;
}

export function WaitingFooter(props: WaitingFooterProps) {
  const { role, isDebate, canStart, joined, isReady, joinSubmitting, readySubmitting, onHostEdit, onHostStart, onGuestPress } = props;

  if (role === 'host') {
    return (
      <View style={styles.footer}>
        <Pressable style={styles.secondaryBtn} onPress={onHostEdit}>
          <Text style={styles.secondaryText}>설정변경</Text>
        </Pressable>
        <Pressable
          style={[styles.primaryBtn, !canStart && { opacity: 0.5 }]}
          onPress={async () => {
            if (!canStart) {
              try { Alert.alert('시작 불가', '모든 참가자가 준비되지 않았거나 인원이 부족합니다.'); } catch {}
              return;
            }
            await onHostStart();
          }}
        >
          <Text style={styles.primaryText}>대화시작</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.footer}>
      <Pressable
        style={[styles.primaryBtn, (!joined || joinSubmitting || readySubmitting) && { opacity: 0.5 }]}
        disabled={!joined || joinSubmitting || readySubmitting}
        onPress={onGuestPress}
      >
        {(joinSubmitting || readySubmitting)
          ? (<ActivityIndicator color="#fff" />)
          : (
            <Text style={styles.primaryText}>
              {!joined ? '참가하기' : (isReady ? '준비 해제' : '준비하기')}
            </Text>
          )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { padding: 16, flexDirection: 'row', gap: 12, justifyContent: 'space-between' },
  secondaryBtn: { flex: 1, backgroundColor: '#F3F4F6', height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  primaryBtn: { flex: 1, backgroundColor: '#111827', height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: '#111827', fontWeight: '800' },
  primaryText: { color: '#fff', fontWeight: '800' },
});
