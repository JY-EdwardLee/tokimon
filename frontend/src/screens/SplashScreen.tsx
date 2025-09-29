import * as React from 'react';
import { View, StyleSheet, Image } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';

import { useRouter } from 'expo-router';
import { getTokens } from '../utils/authStorage';

export const SplashScreen: React.FC = () => {
  //const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const router = useRouter();
  const [checking, setChecking] = React.useState(true);

  React.useEffect(() => {
    (async () => {
      try {
        const { accessToken } = await getTokens();
        if (accessToken) {
          router.replace('/(app)/home');
          return;
        }
      } finally {
        setChecking(false);
      }
    })();
  }, [router]);

  return (
    <ScreenContainer style={styles.center}>
      <View style={styles.logoWrap}>
        <Image source={require('../../assets/toki_logo.png')} style={styles.logoImage} />
      </View>
      {!checking && (
      <View style={styles.buttons}>
        <GradientButton title="Log in" onPress={() => router.replace('/login')} style={styles.button} />
        <GradientButton title="Sign up" onPress={() => router.replace('/signup')} />
      </View>
      )}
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
