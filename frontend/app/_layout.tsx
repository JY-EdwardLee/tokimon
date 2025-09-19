import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { WebSocketProvider } from '../src/providers/WebSocketProvider';

export default function Layout() {
  const [fontsLoaded] = useFonts({
    // Explicitly require TTF so the font is bundled in release
    MaterialCommunityIcons: require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf'),
  });

  if (!fontsLoaded) {
    // Optionally render a lightweight placeholder or null until fonts are ready
    return null;
  }

  return (
    <SafeAreaProvider>
      <WebSocketProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />
      </WebSocketProvider>
    </SafeAreaProvider>
  );
}
