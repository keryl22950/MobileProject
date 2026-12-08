import React, { useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, spacing, controls } from '../theme';

const foreground = {
  primary: colors.onPrimary,
  secondary: colors.text,
  quiet: colors.primary,
  danger: colors.danger,
};

export default function Button({
  label,
  icon,
  iconOnly = false,
  compact = false,
  align = 'center',
  variant = 'primary',
  loading = false,
  disabled = false,
  onPress,
  style,
  accessibilityLabel,
  ...props
}) {
  const running = useRef(false);
  const inactive = loading || disabled;
  const color = foreground[variant];

  async function press(event) {
    if (inactive || running.current) return;
    running.current = true;
    try {
      await onPress?.(event);
    } finally {
      running.current = false;
    }
  }

  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={press}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        iconOnly && styles.iconOnly,
        styles[variant],
        align === 'start' && styles.start,
        style,
        pressed && (variant === 'primary' ? styles.pressedPrimary : styles.pressed),
        disabled && !loading && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={color} accessible={false} />
      ) : icon ? (
        <Ionicons name={icon} size={20} color={color} accessible={false} />
      ) : null}
      {!iconOnly && <Text style={[styles.label, compact && styles.compactLabel, { color }]}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: controls.height,
    minWidth: controls.touchTarget,
    borderRadius: controls.radius,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { minHeight: controls.touchTarget, paddingHorizontal: spacing.sm },
  iconOnly: { width: controls.touchTarget, minHeight: controls.touchTarget, paddingHorizontal: 0 },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  quiet: { backgroundColor: 'transparent' },
  danger: { backgroundColor: 'transparent' },
  start: { justifyContent: 'flex-start' },
  pressed: { opacity: 0.72 },
  pressedPrimary: { backgroundColor: colors.primaryPressed },
  disabled: { opacity: 0.48 },
  label: { fontWeight: '700', fontSize: controls.labelSize, textAlign: 'center', flexShrink: 1 },
  compactLabel: { fontSize: controls.compactLabelSize },
});
