import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

export default function TabLayout(){
    return (
        <SafeAreaProvider>
            <Tabs
            screenOptions={{
                headerShown: false,     // 상단 헤더 숨김
            }}
        >
                <Tabs.Screen name="friends" />
                <Tabs.Screen name="home"/>
                <Tabs.Screen name='comunity'/>
            </Tabs>
        </SafeAreaProvider>
        
    );
}