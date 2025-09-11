import * as React from 'react';
import { View, Image, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { colors } from '../theme/colors';
import { ms } from '../utils/scale';

export interface ProfileAvatarPickerProps {
  uri: string | null;
  onChange: (uri: string | null) => void;
  hint?: string;
}

export const ProfileAvatarPicker: React.FC<ProfileAvatarPickerProps> = (props: ProfileAvatarPickerProps) => {
  const { uri, onChange, hint } = props;
  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('권한 필요', '프로필 이미지를 선택하려면 갤러리 접근 권한이 필요합니다.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        onChange(result.assets[0].uri);
      }
    } catch (e) {
      console.warn(e);
      Alert.alert('오류', '이미지를 선택하는 중 문제가 발생했습니다.');
    }
  };

  return (
    <View style={styles.wrap}>
      <TouchableOpacity activeOpacity={0.9} onPress={pickImage}>
        {uri ? (
          <Image source={{ uri }} style={styles.avatar} />
        ) : (
          <Image source={require('../../assets/avatar_default.jpg')} style={styles.avatar} />
        )}
      </TouchableOpacity>
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  avatar: {
    width: ms(60),
    height: ms(60),
    borderRadius: ms(36),
    borderWidth: ms(2),
    borderColor: 'rgba(255,255,255,0.5)',
  },
  hint: { color: colors.textSecondary, marginTop: ms(4), fontSize: ms(11) },
});
