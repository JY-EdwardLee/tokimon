import React, { useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useRouter } from 'expo-router';

export const FriendsScreen: React.FC = () => {

    return(
        <ScreenContainer>
            <View>
                <Text>안녕하세요</Text>
            </View>
        </ScreenContainer>
    );
};
