import React, { useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Image } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { useRouter } from 'expo-router';

export const LoginScreen: React.FC = () => {
  //const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const onLogin = () => {
    // TODO: hook up to backend
    // navigation.navigate('EditProfile');
    router.replace('/edit-profile');
  };

  return (
    <ScreenContainer style={styles.container}>
      <View style={styles.hero}>
        <Image source={require('../../assets/startilu.png')} style={styles.illustration} />
      </View>
      <View style={styles.card}>
        <View style={styles.header}> 
          <Text style={styles.title}>Log in</Text>
        </View>
        <Text style={styles.label}>ID</Text>
        <TextField leftIconName="mail-outline" placeholder="ID" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
        <Text style={[styles.label, { marginTop: 6 }]}>비밀번호</Text>
        <TextField leftIconName="key-outline" placeholder="비밀번호" secureTextEntry value={password} onChangeText={setPassword} />
        <GradientButton title="Log in" onPress={onLogin} style={{ marginTop: 12 }} />
        <TouchableOpacity onPress={() => router.replace('/signup')}>
          <Text style={styles.link}>계정이 없으신가요? Sign up</Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: { paddingTop: 0 },
  hero: {
    height: 240,
    backgroundColor: 'rgba(14, 10, 24, 0.9)',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginHorizontal: -24,
    paddingRight: 8,
  },
  illustration: { width: '70%', height: 150, resizeMode: 'contain', transform: [{ translateX: 50 }] },
  header: { marginTop: 8, marginBottom: 16, alignItems: 'center' },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '800' },
  label: { color: colors.textSecondary, marginBottom: 6 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    marginTop: -24,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  link: { color: colors.textSecondary, textAlign: 'center', marginTop: 14 },
});
