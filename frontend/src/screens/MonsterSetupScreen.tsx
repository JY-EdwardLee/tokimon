import React, { useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useRouter } from 'expo-router';

export const MonsterSetupScreen: React.FC = () => {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  return (
    <ScreenContainer>
      <View style={styles.header}> 
        <Text style={styles.title}>Create your own monster!</Text>
      </View>
      <View style={styles.card}>
        <TextField placeholder="몬스터 이름" value={name} onChangeText={setName} />
        <TextField placeholder="설명" value={description} onChangeText={setDescription} multiline numberOfLines={4} style={{ height: 120, textAlignVertical: 'top' }} />
        <GradientButton title="Create" onPress={() => {router.replace("/friends")}} style={{ marginTop: 8 }} />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { marginTop: 12, marginBottom: 16 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  },
});
