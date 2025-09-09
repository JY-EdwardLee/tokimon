import React, { useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';

export const EditProfileScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [nickname, setNickname] = useState('');
  const [birthday, setBirthday] = useState('');

  return (
    <ScreenContainer>
      <View style={styles.header}> 
        <Text style={styles.title}>Edit profile</Text>
      </View>
      <View style={styles.card}>
        <TextField placeholder="닉네임" value={nickname} onChangeText={setNickname} />
        <TextField placeholder="생년월일 (YYYY-MM-DD)" value={birthday} onChangeText={setBirthday} />
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
          <GradientButton title="Back" onPress={() => navigation.goBack()} style={{ flex: 1 }} />
          <GradientButton title="Save" onPress={() => navigation.navigate('MonsterSetup')} style={{ flex: 1 }} />
        </View>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { marginTop: 12, marginBottom: 16 },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '800' },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  },
});
