import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import CustomTabBar from "../../src/components/navigation/CustomTabBar";

export default function TabLayout(){
    return (
        <SafeAreaProvider>
            <Tabs
                screenOptions={{
                    headerShown: false,     // 상단 헤더 숨김
                }}
                tabBar={(props) => <CustomTabBar {...props} />}
            >
                <Tabs.Screen name="friends/index"/>
                <Tabs.Screen name="home/index"/>
                <Tabs.Screen name="community/index"/>
            </Tabs>
        </SafeAreaProvider>
    );
}