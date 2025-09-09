// components/Alarm.tsx
import React, { ReactNode } from 'react';
import { StyleSheet, ColorValue, Image, View, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';


type AlarmProps = {
  count?: number;
};

export const Alarm: React.FC<AlarmProps> = ({count = 1}) => {
  return (
    <View style={styles.container}>
        <Image source={require('../../assets/icons/bell-icon.png')} style={styles.icon}/>
        {count > 0 && (
            <View style={styles.badge}>
                <Text style={styles.badgeText}>{count}</Text>
            </View>
        )}
    </View>
    
    
  );
};

const styles = StyleSheet.create({
    container:{
        position:'relative',
        alignItems: 'center',
        justifyContent: 'center',
    },
    icon: { 
        position:'absolute',
        right: -1,
        top: -1,
        width: 70, 
        height: 70,
    },
    badge:{
        position:'absolute',
        right: 16,
        top: 17,
        minWidth: 18,
        height:18,
        backgroundColor: '#FF0000',
        borderRadius: 30,
        textAlign:'center',
        alignItems: 'center',
        justifyContent:'center',
    },
    badgeText:{
        color:'white',
        fontSize: 12,
    }
});
