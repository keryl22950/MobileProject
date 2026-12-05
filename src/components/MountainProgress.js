import React, { useEffect, useMemo, useState } from 'react';
import { AppState, Image, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme';
import { createMountainWaypoints, getMountainTrail, getUntraveledDashes } from '../utils/mountainTrail';
import { getMountainLighting, getNextMountainLightingChange } from '../utils/mountainLighting';
import Countdown from './Countdown';

// PNG copies of the supplied SVGs for the native image renderer.
const mountainArtwork = {
  day: require('../../assets/mountains/day.png'),
  night: require('../../assets/mountains/night.png'),
};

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

export default function MountainProgress({ percent, reachedCount, goalCount, deadline, countdownLabel, trailSeed }) {
  const [size, setSize] = useState(null);
  const [lighting, setLighting] = useState(() => getMountainLighting(new Date()));
  const reached = goalCount > 0 && reachedCount === goalCount;
  const accent = reached ? colors.success : colors.primary;
  const waypoints = useMemo(() => createMountainWaypoints(trailSeed), [trailSeed]);
  const trail = size ? getMountainTrail(size.width, size.height, percent, waypoints, goalCount) : null;
  const dashes = trail ? getUntraveledDashes(trail.sections) : [];

  useEffect(() => {
    let timer;
    function refreshLighting() {
      clearTimeout(timer);
      const now = new Date();
      setLighting(getMountainLighting(now));
      timer = setTimeout(refreshLighting, getNextMountainLightingChange(now) - now);
    }
    refreshLighting();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshLighting();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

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
        <Image source={mountainArtwork[lighting]} style={styles.artwork} resizeMode="stretch" />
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
            {trail.checkpoints.map((checkpoint) => (
              <View key={checkpoint.percent} style={[styles.checkpoint, { left: checkpoint.x, top: checkpoint.y }]}>
                <View
                  style={[
                    styles.checkpointPin,
                    { backgroundColor: percent >= checkpoint.percent ? accent : colors.background },
                  ]}
                />
                {goalCount <= 5 && (
                  <Text style={styles.checkpointLabel} numberOfLines={1}>
                    {Math.round(checkpoint.percent)} %
                  </Text>
                )}
              </View>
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
        <View style={styles.readout}>
          <Countdown target={deadline} label={countdownLabel} compact hero warnOnDeadline />
        </View>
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
        {reached && <Text style={[styles.footerText, styles.reached]}>Sommet atteint</Text>}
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
    columnGap: spacing.sm,
    padding: spacing.sm,
  },
  label: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  readout: { padding: spacing.sm, backgroundColor: '#101827E8', borderRadius: 10, maxWidth: '64%' },
  progress: { alignItems: 'flex-end', padding: spacing.sm, backgroundColor: '#101827E8', borderRadius: 10 },
  percent: { fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  scene: StyleSheet.absoluteFill,
  artwork: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  flag: { position: 'absolute', height: 22, borderLeftWidth: 2 },
  flagCloth: { width: 15, height: 8, borderTopRightRadius: 2, borderBottomRightRadius: 2 },
  checkpoint: { position: 'absolute' },
  checkpointPin: {
    position: 'absolute',
    left: -5,
    top: -5,
    width: 10,
    height: 10,
    borderWidth: 2,
    borderColor: colors.text,
    borderRadius: 2,
    transform: [{ rotate: '45deg' }],
  },
  checkpointLabel: {
    position: 'absolute',
    left: 10,
    top: -9,
    minWidth: 31,
    textAlign: 'center',
    color: colors.text,
    backgroundColor: '#101827E8',
    borderRadius: 5,
    overflow: 'hidden',
    paddingHorizontal: 4,
    paddingVertical: 2,
    fontSize: 10,
    fontWeight: '700',
  },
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
    marginLeft: 'auto',
  },
  reached: { color: colors.success, fontWeight: '700', marginLeft: 0 },
});
