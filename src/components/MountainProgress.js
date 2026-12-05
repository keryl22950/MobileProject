import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme';
import { getMountainTrail } from '../utils/mountainTrail';
import Countdown from './Countdown';

const artwork = require('../../assets/event-mountain.png');

function TrailSection({ section, length, color, thickness }) {
  if (length <= 0) return null;
  const width = length + thickness;
  const midpoint = length / (2 * section.length);
  return (
    <View
      style={{
        position: 'absolute',
        width,
        height: thickness,
        left: section.start.x + section.dx * midpoint - width / 2,
        top: section.start.y + section.dy * midpoint - thickness / 2,
        borderRadius: thickness / 2,
        backgroundColor: color,
        transform: [{ rotate: `${section.angle}rad` }],
      }}
    />
  );
}

export default function MountainProgress({ percent, reachedCount, goalCount, deadline, countdownLabel }) {
  const [size, setSize] = useState(null);
  const reached = goalCount > 0 && reachedCount === goalCount;
  const accent = reached ? colors.success : colors.primary;
  const trail = size ? getMountainTrail(size.width, size.height, percent) : null;

  function measure({
    nativeEvent: {
      layout: { width, height },
    },
  }) {
    setSize((previous) => (previous?.width === width && previous.height === height ? previous : { width, height }));
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Progression globale"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
        >
          <Text style={styles.label}>Progression globale</Text>
          <Text style={[styles.percent, { color: accent }]}>{percent} %</Text>
        </View>
        <Countdown target={deadline} label={countdownLabel} compact warnOnDeadline />
      </View>

      <View
        style={styles.scene}
        onLayout={measure}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Image source={artwork} style={styles.artwork} resizeMode="stretch" />
        {trail && (
          <>
            {trail.sections.map((section, index) => (
              <TrailSection key={index} section={section} length={section.length} color={colors.muted} thickness={3} />
            ))}
            {trail.sections.map((section, index) => (
              <TrailSection key={index} section={section} length={section.traveled} color={accent} thickness={5} />
            ))}
            <View style={[styles.flag, { left: trail.summit.x, top: trail.summit.y - 22, borderColor: colors.text }]}>
              <View style={[styles.flagCloth, { backgroundColor: reached ? accent : colors.text }]} />
            </View>
            <View style={[styles.halo, { left: trail.marker.x - 12, top: trail.marker.y - 12 }]} />
            <View
              style={[styles.marker, { left: trail.marker.x - 7, top: trail.marker.y - 7, backgroundColor: accent }]}
            />
          </>
        )}
      </View>

      <View style={styles.footer}>
        <Text style={[styles.footerText, reached && styles.reached]}>
          {reached ? 'Sommet atteint' : 'Sommet à 100 %'}
        </Text>
        <Text style={styles.footerText}>
          {reachedCount}/{goalCount} {goalCount === 1 ? 'objectif atteint' : 'objectifs atteints'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: spacing.md,
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    columnGap: spacing.md,
    rowGap: spacing.sm,
  },
  label: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  percent: { fontSize: 32, fontWeight: '800', fontVariant: ['tabular-nums'] },
  scene: {
    width: '100%',
    aspectRatio: 1152 / 660,
    maxHeight: 244,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: colors.background,
  },
  artwork: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  flag: { position: 'absolute', height: 22, borderLeftWidth: 2 },
  flagCloth: { width: 15, height: 8, borderTopRightRadius: 2, borderBottomRightRadius: 2 },
  halo: { position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: '#EDF3FF30' },
  marker: { position: 'absolute', width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.text },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  footerText: { color: colors.muted, fontSize: 12 },
  reached: { color: colors.success, fontWeight: '700' },
});
