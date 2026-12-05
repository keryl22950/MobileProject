import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { colors } from '../theme';

export default function PrimaryButton({ style, disabled, ...props }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      disabled={disabled}
      style={({ pressed }) => [style, pressed ? styles.pressed : styles.primary, disabled && styles.disabled]}
    />
  );
}

const styles = StyleSheet.create({
  primary: { backgroundColor: colors.primary },
  pressed: { backgroundColor: colors.primaryPressed },
  disabled: { opacity: 0.6 },
});
