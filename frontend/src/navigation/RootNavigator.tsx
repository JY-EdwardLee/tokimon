import React from 'react';
import { NavigationContainer, DefaultTheme, Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors } from '../theme/colors';
import { SplashScreen } from '../screens/SplashScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { SignUpScreen } from '../screens/SignUpScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { MonsterSetupScreen } from '../screens/MonsterSetupScreen';
import { MonsterHomeScreen } from '../screens/MonsterHomeScreen';
import { MonsterDetailScreen } from '../screens/MonsterDetailScreen';

export type RootStackParamList = {
  Splash: undefined;
  Login: undefined;
  SignUp: undefined;
  EditProfile: undefined;
  MonsterSetup: undefined;
  MonsterHome: undefined;
  MonsterDetail: { id: string; name: string; level: number; bubble: string; image: any };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const navTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: 'transparent',
    text: colors.textPrimary,
    border: colors.border,
    primary: colors.primary,
    card: colors.card,
    notification: colors.secondary,
  },
};

export const RootNavigator = () => {
  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{ headerShown: false, animation: 'fade' }}
      >
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="SignUp" component={SignUpScreen} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} />
        <Stack.Screen name="MonsterSetup" component={MonsterSetupScreen} />
        <Stack.Screen name="MonsterHome" component={MonsterHomeScreen} />
        <Stack.Screen name="MonsterDetail" component={MonsterDetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
