import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CHALLENGE_PRESETS } from '../data/presets';
import { colors, spacing } from '../theme';

const categories = [...new Set(CHALLENGE_PRESETS.map((preset) => preset.category))];

export default function PresetPicker({ selected, onSelect, allowCustom = false }) {
  return categories.map((category) => {
    const presets = CHALLENGE_PRESETS.filter(
      (preset) => preset.category === category && (allowCustom || preset.id !== 'custom')
    );
    if (!presets.length) return null;
    return (
      <View key={category}>
        <Text style={styles.category}>{category}</Text>
        <View style={styles.grid}>
          {presets.map((preset) => (
            <Pressable
              key={preset.id}
              accessibilityRole="button"
              accessibilityState={{ selected: selected === preset.id }}
              style={[styles.item, selected === preset.id && styles.selected]}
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
    width: '31%',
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
  label: { color: colors.text, textAlign: 'center', fontSize: 12 },
});
