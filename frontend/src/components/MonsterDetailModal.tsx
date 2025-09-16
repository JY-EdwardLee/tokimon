import React, { useState, useEffect } from 'react';

import {
    View,
    Text,
    StyleSheet,
    Image,
    Pressable,
    Modal,
    ActivityIndicator,
} from 'react-native';
import AntDesign from '@expo/vector-icons/AntDesign';
import { resolveMonsterImage } from '../utils/monsterImages';

interface MonsterDetail {
    monsterName: string;
    level: number;
    speechStyle: number;
    affection: number;
    win: number;
    defeats: number;
    imageUrl: string;
    createdAt: string;
}

interface ApiResponse {
    success: boolean;
    message: string;
    data: MonsterDetail;
    timestamp: string;
}

export const MonsterDetailModal = ({
    userMonsterId,
    userName,
    visible,
    onClose,
}: {
    userMonsterId: number;
    userName?: string;
    visible: boolean;
    onClose: () => void;
}) => {
    //const [master, setMaster] = useState('');
    const [monster, setMonster] = useState<MonsterDetail | null>(null);
    const [loading, setLoading] = useState(false);

    //setMaster(userName);

    /* api 완성되면 쓰기
    useEffect(() => {
      if (!visible) return;
      setLoading(true);
      fetch(`https://your-api.com/api/monsters/${userMonsterId}`)
        .then((res) => res.json())
        .then((json: ApiResponse) => {
          if (json.success) setMonster(json.data);
        })
        .catch((err) => console.error(err))
        .finally(() => setLoading(false));
    }, [visible, userMonsterId]);
      */

    useEffect(() => {
        if (!visible) return;
        setLoading(true);

        // ✅ API 대신 더미 데이터로 세팅
        setTimeout(() => {
            setMonster({
                monsterName: '마루',
                level: 3,
                speechStyle: 1,
                affection: 75,
                win: 10,
                defeats: 5,
                imageUrl: 'https://placekitten.com/200/200', // 샘플 이미지 URL
                createdAt: new Date().toISOString(),
            });
            setLoading(false);
        }, 800); // 로딩 효과 확인용
    }, [visible, userMonsterId]);

    return (
        <Modal animationType="slide" transparent={true} visible={visible} onRequestClose={onClose}>
            <View style={styles.centerView}>
                <View style={styles.modalContainer}>
                    <Pressable style={styles.closeBtn} onPress={onClose}>
                        <Text style={{ fontSize: 20, color: '#1F1F1F' }}>×</Text>
                    </Pressable>

                    {loading ? (
                        <ActivityIndicator size="large" color="#666" />
                    ) : monster ? (
                        <View style={{ alignItems: 'center', marginTop: 6 }}>
                            <Image
                                source={resolveMonsterImage({ level: monster.level, imageUrl: monster.imageUrl })}
                                style={{ width: 120, height: 120 }}
                            />
                            <View style={styles.infoLayout}>
                                <Text style={styles.cardName}>{userName}</Text>
                                <Text style={{fontSize: 16, marginVertical: 8,}}> 님의 </Text>
                                <Text style={styles.cardName}>{monster.monsterName}</Text>
                            </View>

                            

                            <View style={styles.infoLayout}>
                                <View style={styles.infoContainer}>
                                    <Text style={{fontWeight: '500',}}>
                                        Lv.
                                    </Text>
                                    <Text style={{fontWeight: 'bold', fontSize:20, margin: 5}}>
                                        {monster.level}
                                    </Text>
                                </View>
                                <View style={styles.infoContainer}>
                                    <View style={styles.infoLayout}>
                                        <AntDesign name="exclamationcircle" size={20} color="black" style={{marginRight: 5}}/>
                                        <Text style={{fontWeight: '500',}}>
                                            토론전적
                                        </Text>
                                    </View>
                                    <Text style={{fontWeight: '500', fontSize:20, margin: 5}}>
                                        {monster.win}승 {monster.defeats}패
                                    </Text>
                                </View>
                            </View>


                            {/* <Text style={styles.cardName}>{monster.monsterName}</Text>
              <Text style={styles.detailText}>레벨: {monster.level}</Text>
              <Text style={styles.detailText}>승/패: {monster.win}승 {monster.defeats}패</Text>
              <Text style={styles.detailText}>친밀도: {monster.affection}</Text> */}
                        </View>
                    ) : (
                        <Text>데이터를 불러올 수 없습니다.</Text>
                    )}
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    centerView: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.3)',
    },
    modalContainer: {
        width: 280,
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
    },
    closeBtn: {
        position: 'absolute',
        top: 8,
        right: 8,
    },
    cardName: {
        fontSize: 20,
        fontWeight: 'bold',
        marginVertical: 8,
    },
    detailText: {
        fontSize: 16,
        marginVertical: 2,
    },
    infoLayout:{
        display:'flex',
        flexDirection:'row',
        justifyContent:'space-around'
    },
    infoContainer:{
        margin: 10,
        backgroundColor: 'white',
        borderRadius: 20,
        width: 120,
        height: 80,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 0,
        },
        shadowOpacity: 0.12,
        shadowRadius: 4,
        elevation: 2,
        justifyContent:'center'
    }
});