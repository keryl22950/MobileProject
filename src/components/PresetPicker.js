import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { CHALLENGE_PRESETS } from '../data/presets';
import { colors, spacing } from '../theme';

const categories = [...new Set(CHALLENGE_PRESETS.map((preset) => preset.category))];

export default function PresetPicker({ selected, onSelect, allowCustom = false }) {
  const { width, fontScale } = useWindowDimensions();
  const choiceWidth = fontScale >= 1.8 ? '100%' : fontScale >= 1.3 || width < 360 ? '48%' : '31%';
  return categories.map((category) => {
    const presets = CHALLENGE_PRESETS.filter(
      (preset) => preset.category === category && (allowCustom || preset.id !== 'custom')
    );
    if (!presets.length) return null;
    return (
      <View key={category}>
        <Text style={styles.category} accessibilityRole="header">
          {category}
        </Text>
        <View style={styles.grid}>
          {presets.map((preset) => (
            <Pressable
              key={preset.id}
              accessibilityRole="button"
              accessibilityLabel={preset.label}
              accessibilityState={{ selected: selected === preset.id }}
              style={[styles.item, { width: choiceWidth }, selected === preset.id && styles.selected]}
              onPress={() => onSelect(preset)}
            >
              <Text style={styles.icon}>{preset.icon}</Text>
              <Text style={styles.label}>{preset.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  });
}

const styles = StyleSheet.create({
  category: { color: colors.muted, fontWeight: '600', marginBottom: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  item: {
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
  },
  selected: { borderColor: colors.primary, backgroundColor: `${colors.primary}26` },
  icon: { fontSize: 24 },
  label: { color: colors.text, textAlign: 'center', fontSize: 14 },
});
