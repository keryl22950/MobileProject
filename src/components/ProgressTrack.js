import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../theme';

export default function ProgressTrack({ percent, label = 'Progression' }) {
  const value = Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : 0;
  return (
    <View
      style={styles.track}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: value }}
    >
      <View
        style={[styles.fill, { width: `${value}%`, backgroundColor: value === 100 ? colors.success : colors.primary }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, backgroundColor: colors.background, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});
