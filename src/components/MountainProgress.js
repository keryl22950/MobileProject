import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme';
import { getMountainTrail, getUntraveledDashes } from '../utils/mountainTrail';
import { createMountainTerrain } from '../utils/mountainTerrain';
import Countdown from './Countdown';

function TrailSection({ section, offset = 0, length, color, thickness }) {
  if (length <= 0) return null;
  const width = length + thickness;
  const midpoint = (offset + length / 2) / section.length;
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

function MountainRelief({ faces, width, height }) {
  // Overlap neighboring faces by one dp so pixel rounding cannot expose the sky between them.
  return faces.map(({ left, right, leftY, rightY, bottom, color }, index) => {
    const top = Math.min(leftY, rightY);
    const shoulder = Math.max(leftY, rightY);
    const span = (right - left) * width;
    return (
      <React.Fragment key={index}>
        <View
          style={{
            position: 'absolute',
            left: left * width - 0.5,
            top: shoulder * height - 0.5,
            width: span + 1,
            height: (bottom - shoulder) * height + 1,
            backgroundColor: color,
          }}
        />
        {top < shoulder && (
          <View
            style={[
              styles.face,
              {
                left: left * width - 0.5,
                top: top * height,
                borderLeftWidth: leftY > rightY ? span + 1 : 0,
                borderRightWidth: leftY < rightY ? span + 1 : 0,
                borderBottomWidth: (shoulder - top) * height + 1,
                borderBottomColor: color,
              },
            ]}
          />
        )}
      </React.Fragment>
    );
  });
}

export default function MountainProgress({
  percent,
  reachedCount,
  goalCount,
  deadline,
  countdownLabel,
  terrainSeed,
  periodIndex,
}) {
  const [size, setSize] = useState(null);
  const terrain = useMemo(() => createMountainTerrain(terrainSeed, periodIndex), [terrainSeed, periodIndex]);
  const reached = goalCount > 0 && reachedCount === goalCount;
  const accent = reached ? colors.success : colors.primary;
  const trail = size ? getMountainTrail(size.width, size.height, percent, terrain.waypoints) : null;
  const dashes = trail ? getUntraveledDashes(trail.sections) : [];

  function measure({
    nativeEvent: {
      layout: { width, height },
    },
  }) {
    setSize((previous) => (previous?.width === width && previous.height === height ? previous : { width, height }));
  }

  return (
    <View style={styles.card}>
      <View
        style={styles.scene}
        onLayout={measure}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {size && <MountainRelief faces={terrain.faces} width={size.width} height={size.height} />}
        {trail && (
          <>
            {dashes.map((dash, index) => (
              <TrailSection key={index} {...dash} color={colors.background} thickness={7} />
            ))}
            {dashes.map((dash, index) => (
              <TrailSection key={index} {...dash} color={colors.text} thickness={3} />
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
      <View style={styles.header}>
        <Countdown target={deadline} label={countdownLabel} compact hero warnOnDeadline />
        <View
          style={styles.progress}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Progression globale"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
        >
          <Text style={[styles.percent, { color: accent }]}>{percent} %</Text>
          <Text style={styles.label}>Progression</Text>
        </View>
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
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
    width: '100%',
    minHeight: 300,
    aspectRatio: 1.24,
    maxHeight: 420,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    columnGap: spacing.md,
    rowGap: spacing.sm,
    padding: spacing.md,
  },
  label: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  progress: { alignItems: 'flex-end' },
  percent: { fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  scene: StyleSheet.absoluteFill,
  face: {
    position: 'absolute',
    width: 0,
    height: 0,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  flag: { position: 'absolute', height: 22, borderLeftWidth: 2 },
  flagCloth: { width: 15, height: 8, borderTopRightRadius: 2, borderBottomRightRadius: 2 },
  halo: { position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: '#EDF3FF30' },
  marker: { position: 'absolute', width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.text },
  footer: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  footerText: {
    color: colors.text,
    fontSize: 12,
    backgroundColor: '#101827E8',
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  reached: { color: colors.success, fontWeight: '700' },
});
