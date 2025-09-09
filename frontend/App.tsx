import 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { View, ActivityIndicator, Text as RNText, TextInput as RNTextInput } from 'react-native';
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
} from '@expo-google-fonts/poppins';

export default function App() {
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });

  if (!fontsLoaded) {
    return (
      <SafeAreaProvider>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="small" />
        </View>
      </SafeAreaProvider>
    );
  }

  // Apply global font family defaults
  RNText.defaultProps = RNText.defaultProps || {};
  RNText.defaultProps.style = [
    RNText.defaultProps.style,
    { fontFamily: 'Poppins_400Regular' },
  ];

  RNTextInput.defaultProps = RNTextInput.defaultProps || {};
  RNTextInput.defaultProps.style = [
    RNTextInput.defaultProps.style,
    { fontFamily: 'Poppins_400Regular' },
  ];

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <RootNavigator />
    </SafeAreaProvider>
  );
}