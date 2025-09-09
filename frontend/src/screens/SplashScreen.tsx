import React from 'react';
import { View, StyleSheet, Text, Image } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { useRouter } from 'expo-router';

export const SplashScreen: React.FC = () => {
  //const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const router = useRouter();

  return (
    <ScreenContainer style={styles.center}>
      <View style={styles.logoWrap}>
        <Text style={styles.logoText}>chatbotcket{`\n`}monster</Text>
      </View>
      <View style={styles.buttons}>
        <GradientButton title="Log in" onPress={() => router.replace('/login')} style={styles.button} />
        <GradientButton title="Sign up" onPress={() => router.replace('/signup')} />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  center: { justifyContent: 'center' },
  logoWrap: { alignItems: 'center', marginBottom: 48 },
  logoText: { color: colors.textPrimary, fontSize: 28, textAlign: 'center', fontWeight: '800' },
  buttons: { gap: 14 },
  button: { marginBottom: 8 },
});
