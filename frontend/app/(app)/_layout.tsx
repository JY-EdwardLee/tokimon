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
                    // 기본 탭바 컨테이너가 배경/보더를 그리지 않도록 투명 처리
                    tabBarStyle: {
                        backgroundColor: 'transparent',
                        position: 'absolute',
                        borderTopWidth: 0,
                        elevation: 0,
                    },
                    // 씬 컨테이너 배경도 투명 처리 (필요 시)
                    sceneStyle: { backgroundColor: 'transparent' } as any,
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