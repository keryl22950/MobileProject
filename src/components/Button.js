import React, { useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, spacing, controls } from '../theme';
import SurfaceGradient from './SurfaceGradient';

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
  const gradient = (variant === 'primary' || variant === 'secondary') && !(style && StyleSheet.flatten(style)?.backgroundColor);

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
        pressed && styles.pressed,
        disabled && !loading && styles.disabled,
      ]}
    >
      {gradient && <SurfaceGradient tone={variant} style={[styles.fill, variant === 'secondary' && styles.innerFill]} />}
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
  fill: { borderRadius: controls.radius },
  innerFill: { margin: 1, borderRadius: controls.radius - 1 },
  disabled: { opacity: 0.48 },
  label: { fontWeight: '700', fontSize: controls.labelSize, textAlign: 'center', flexShrink: 1 },
  compactLabel: { fontSize: controls.compactLabelSize },
});
