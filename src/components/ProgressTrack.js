import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { colors } from '../theme';

export default function ProgressTrack({ percent, label = 'Progression' }) {
  const value = Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : 0;
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(value));
  const [width] = useState(() => progress.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }));

  useEffect(() => {
    if (reduced) {
      progress.setValue(value);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: value,
      duration: 220,
      useNativeDriver: false,
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduced, value]);
  return (
    <View
      style={styles.track}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: value }}
    >
      <Animated.View
        style={[
          styles.fill,
          { width: reduced ? `${value}%` : width, backgroundColor: value === 100 ? colors.success : colors.primary },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, backgroundColor: colors.background, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});
