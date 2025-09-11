import React from 'react';
import { View, StyleSheet, Image } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';

import { useRouter } from 'expo-router';

export const SplashScreen: React.FC = () => {
  //const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const router = useRouter();

  return (
    <ScreenContainer style={styles.center}>
      <View style={styles.logoWrap}>
        <Image source={require('../../assets/toki_logo.png')} style={styles.logoImage} />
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
  logoWrap: { alignItems: 'center', marginBottom: 40 },
  logoImage: { width: 180, height: 180, resizeMode: 'contain' },
  buttons: { gap: 14, fontFamily: 'Poppins_600SemiBold' },
  button: { marginBottom: 8 },
});
