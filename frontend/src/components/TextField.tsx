import React from 'react';
import { View, TextInput, StyleSheet, TextInputProps, ViewStyle, TouchableOpacity, Text, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

type Props = TextInputProps & {
  leftIconName?: keyof typeof Ionicons.glyphMap;
  containerStyle?: ViewStyle;
  inputColor?: string;
  rightButton?: {
    text: string;
    onPress: () => void;
    loading?: boolean;
    disabled?: boolean;
  };
  validationState?: 'idle' | 'checking' | 'success' | 'error';
};

export const TextField: React.FC<Props> = ({
  style,
  placeholderTextColor = colors.textSecondary,
  leftIconName,
  containerStyle,
  inputColor,
  rightButton,
  validationState = 'idle',
  ...rest
}) => {
  const renderRightContent = () => {
    if (validationState === 'success') {
      return (
        <View style={styles.successIcon}>
          <Ionicons name="checkmark-circle" size={20} color="#10B981" />
        </View>
      );
    }
    
    if (rightButton) {
      return (
        <TouchableOpacity
          style={[styles.rightButton, rightButton.disabled && styles.rightButtonDisabled]}
          onPress={rightButton.onPress}
          disabled={rightButton.disabled || rightButton.loading}
        >
          {rightButton.loading ? (
            <ActivityIndicator color={colors.textPrimary} size="small" />
          ) : (
            <Text style={styles.rightButtonText}>{rightButton.text}</Text>
          )}
        </TouchableOpacity>
      );
    }
    
    return null;
  };

  return (
    <View style={[
      styles.wrapper, 
      validationState === 'success' && styles.wrapperSuccess,
      validationState === 'error' && styles.wrapperError,
      containerStyle
    ]}>
      {leftIconName ? (
        <View style={styles.iconWrap}>
          <Ionicons name={leftIconName} size={18} color={colors.textSecondary} />
        </View>
      ) : null}
      <TextInput
        placeholderTextColor={placeholderTextColor}
        style={[
          styles.input, 
          { color: inputColor ?? colors.textPrimary },
          (rightButton || validationState === 'success') && styles.inputWithButton,
          style
        ]}
        {...rest}
      />
      {renderRightContent()}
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
  wrapperSuccess: {
    borderColor: '#10B981',
  },
  wrapperError: {
    borderColor: colors.danger,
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
  inputWithButton: {
    paddingRight: 8,
  },
  rightButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: colors.border,
    minWidth: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightButtonDisabled: {
    opacity: 0.6,
  },
  rightButtonText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  successIcon: {
    paddingRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
