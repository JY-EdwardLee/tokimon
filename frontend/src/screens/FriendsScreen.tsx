import React, { useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MainScreenContainer } from '../components/MainScreenContainer';
import { Alarm } from '../components/Alarm';
import { TextInput } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

export const FriendsScreen: React.FC = () => {

    return(
        <MainScreenContainer
            colors={['#E9EDF5', '#F6F6F5', '#DBE4F5'] as const}        
        > // 배경
            <SafeAreaView>
                <View style={styles.topContainer}> //상단 
                <Text style={styles.friendsText}>Friends</Text>
                <Alarm/>
                </View>

                <View> //검색 및 친구추가
                    <View style={styles.searchBox}> //검색
                        <TextField/>
                    </View>
                    <View> // 친구추가

                    </View>
                </View>

                <View> 
                    <View> // 친구

                    </View>
                    <View> // 친구 수락 대기

                    </View>
                    <View> // 친구 요청 대기

                    </View>
                </View>

                <View>// 친구 목록

                </View>
            </SafeAreaView>
            
            

        </MainScreenContainer>
    );
};

const styles = StyleSheet.create({
    topContainer:{
        display:'flex',
        flexDirection: 'row',
        justifyContent:'space-between',
        paddingHorizontal: 20,
    },
    friendsText:{
        color: '#7F7F7F',
        fontFamily:'Poppins',
        fontSize: 30,
        fontStyle: 'normal',
        fontWeight:'900',
        lineHeight: 80,
    },

    searchBox:{
        backgroundColor:'white',
        borderRadius:50,
        height: 44,
        boxShadow: '0px 0px 4px rgba(0, 0, 0, 0.25)',

    }
});