import React from 'react';
import { View, StyleSheet, Text, Image } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';

export const SplashScreen: React.FC<NativeStackScreenProps<RootStackParamList, 'Splash'>> = ({ navigation }) => {
  return (
    <ScreenContainer style={styles.center}>
      <View style={styles.logoWrap}>
        <Text style={styles.logoText}>chatbotcket{`\n`}monster</Text>
      </View>
      <View style={styles.buttons}>
        <GradientButton title="Log in" onPress={() => navigation.replace('Login')} style={styles.button} />
        <GradientButton title="Sign up" onPress={() => navigation.replace('SignUp')} />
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
