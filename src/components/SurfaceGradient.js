import React from 'react';
import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { gradients, surfaces } from '../theme';

export default function SurfaceGradient({ tone = 'background', style }) {
  return (
    <LinearGradient
      colors={gradients[tone]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, tone === 'card' && styles.card, style]}
    />
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: surfaces.card.borderRadius },
});
