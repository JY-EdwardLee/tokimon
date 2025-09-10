import React from 'react';
import { View, TextInput, StyleSheet, TextInputProps, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

type Props = TextInputProps & {
  leftIconName?: keyof typeof Ionicons.glyphMap;
  containerStyle?: ViewStyle;
  inputColor?: string;
};

export const TextField: React.FC<Props> = ({
  style,
  placeholderTextColor = colors.textSecondary,
  leftIconName,
  containerStyle,
  inputColor,
  ...rest
}) => {
  return (
    <View style={[styles.wrapper, containerStyle]}>
      {leftIconName ? (
        <View style={styles.iconWrap}>
          <Ionicons name={leftIconName} size={18} color={colors.textSecondary} />
        </View>
      ) : null}
      <TextInput
        placeholderTextColor={placeholderTextColor}
        style={[styles.input, { color: inputColor ?? colors.textPrimary }, style]}
        {...rest}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputBg,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    marginBottom: 14,
  },
  iconWrap: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    paddingRight: 16,
    paddingVertical: 14,
    color: colors.textPrimary,
    fontSize: 16,
  },
});
