import React, { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Image, StyleSheet, Text, View } from 'react-native';
import Button from './Button';
import { useIsFocused } from '@react-navigation/native';
import { colors, spacing } from '../theme';
import {
  createMountainWaypoints,
  getMountainTrail,
  getTrailHighlight,
  getUntraveledDashes,
} from '../utils/mountainTrail';
import { getMountainScene, getNextMountainLightingChange } from '../utils/mountainLighting';
import { useMountainWeather } from '../hooks/useMountainWeather';
import Countdown from './Countdown';

// PNG copies of the supplied SVGs for the native image renderer.
const mountainArtwork = {
  jour: require('../../assets/mountains/jour.png'),
  nuit: require('../../assets/mountains/nuit.png'),
  'lever-soleil': require('../../assets/mountains/lever-soleil.png'),
  matin: require('../../assets/mountains/matin.png'),
  soiree: require('../../assets/mountains/soiree.png'),
  'coucher-soleil': require('../../assets/mountains/coucher-soleil.png'),
  'brouillard-jour': require('../../assets/mountains/brouillard-jour.png'),
  'brouillard-nuit': require('../../assets/mountains/brouillard-nuit.png'),
  'couvert-jour': require('../../assets/mountains/couvert-jour.png'),
  'couvert-nuit': require('../../assets/mountains/couvert-nuit.png'),
  'neige-jour': require('../../assets/mountains/neige-jour.png'),
  'neige-nuit': require('../../assets/mountains/neige-nuit.png'),
  'pluie-jour': require('../../assets/mountains/pluie-jour.png'),
  'pluie-nuit': require('../../assets/mountains/pluie-nuit.png'),
  'tonnerre-jour': require('../../assets/mountains/tonnerre-jour.png'),
  'tonnerre-nuit': require('../../assets/mountains/tonnerre-nuit.png'),
};

function TrailSection({ section, offset = 0, length, color, thickness, opacity }) {
  if (length <= 0) return null;
  const Stroke = opacity == null ? View : Animated.View;
  const width = length + thickness;
  const midpoint = (offset + length / 2) / section.length;
  return (
    <Stroke
      style={{
        position: 'absolute',
        width,
        height: thickness,
        left: section.start.x + section.dx * midpoint - width / 2,
        top: section.start.y + section.dy * midpoint - thickness / 2,
        borderRadius: thickness / 2,
        backgroundColor: color,
        opacity,
        transform: [{ rotate: `${section.angle}rad` }],
      }}
    />
  );
}

function TrailHighlight({ sections, reached }) {
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(
    () => AppState.currentState == null || AppState.currentState === 'active'
  );
  const [reduceMotion, setReduceMotion] = useState(true);
  const [phase] = useState(() => new Animated.Value(0));
  const { strokes, length } = useMemo(() => getTrailHighlight(sections), [sections]);
  const enabled = focused && foreground && !reduceMotion && length > 0;
  const radius = 30;
  const travel = length + 2 * radius;
  const sweepMs = Math.max(1000, Math.min(2900, travel * 7));
  const cycleMs = sweepMs + 1600;

  useEffect(() => {
    let mounted = true;
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (mounted) setReduceMotion(reduced);
      })
      .catch(() => {});
    const app = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => {
      mounted = false;
      motion.remove();
      app.remove();
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    phase.setValue(0);
    const wave = Animated.loop(
      Animated.timing(phase, {
        toValue: 1,
        duration: cycleMs,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      })
    );
    wave.start();
    return () => wave.stop();
  }, [cycleMs, enabled, phase]);

  if (!enabled) return null;
  const distanceToPhase = sweepMs / (cycleMs * travel);
  const highlight = reached ? '#B9FBE0' : '#C1D8FF';

  return strokes.map(({ section, offset, length: strokeLength, midpoint }, index) => (
    <TrailSection
      key={index}
      section={section}
      offset={offset}
      length={strokeLength}
      thickness={5}
      color={highlight}
      opacity={phase.interpolate({
        inputRange: [midpoint, midpoint + radius, midpoint + 2 * radius].map((point) => point * distanceToPhase),
        outputRange: [0, 0.95, 0],
        extrapolate: 'clamp',
      })}
    />
  ));
}

function CheckpointFlag({ checkpoint, passed, reached }) {
  const color = reached ? colors.success : passed ? colors.primary : colors.danger;
  return (
    <View style={[styles.checkpoint, { left: checkpoint.x - 1, top: checkpoint.y - 14 }]}>
      <View style={styles.checkpointPole} />
      <View
        style={[
          styles.checkpointPennant,
          passed || reached
            ? { left: 2, borderLeftWidth: 10, borderLeftColor: color }
            : { right: 2, borderRightWidth: 10, borderRightColor: color },
        ]}
      />
    </View>
  );
}

export default function MountainProgress({ percent, reachedCount, goalCount, deadline, countdownLabel, trailSeed }) {
  const [size, setSize] = useState(null);
  const [sceneTime, setSceneTime] = useState(() => new Date());
  const weather = useMountainWeather();
  const scene = getMountainScene(sceneTime, weather.code);
  const reached = goalCount > 0 && reachedCount === goalCount;
  const accent = reached ? colors.success : colors.primary;
  const waypoints = useMemo(() => createMountainWaypoints(trailSeed), [trailSeed]);
  const trail = useMemo(
    () => (size ? getMountainTrail(size.width, size.height, percent, waypoints, goalCount) : null),
    [size, percent, waypoints, goalCount]
  );
  const dashes = useMemo(() => (trail ? getUntraveledDashes(trail.sections) : []), [trail]);

  useEffect(() => {
    let timer;
    function refreshLighting() {
      clearTimeout(timer);
      const now = new Date();
      setSceneTime(now);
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
    <View>
      <View style={styles.card}>
        <View
          style={styles.scene}
          onLayout={measure}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Image source={mountainArtwork[scene]} style={styles.artwork} resizeMode="stretch" resizeMethod="resize" />
          {trail && (
            <>
              {dashes.map((dash, index) => (
                <TrailSection key={index} {...dash} color={colors.background} thickness={5} />
              ))}
              {dashes.map((dash, index) => (
                <TrailSection key={index} {...dash} color={colors.text} thickness={3} />
              ))}
              {trail.sections.map((section, index) => (
                <TrailSection key={index} section={section} length={section.traveled} color={accent} thickness={5} />
              ))}
              {percent > 0 && <TrailHighlight sections={trail.sections} reached={reached} />}
              {trail.checkpoints.map((checkpoint) => (
                <CheckpointFlag
                  key={checkpoint.percent}
                  checkpoint={checkpoint}
                  passed={percent >= checkpoint.percent}
                  reached={reached}
                />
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
      {weather.enabled !== null && (
        <Button
          label={weather.enabled ? 'Météo · Open-Meteo' : 'Météo locale'}
          variant="quiet"
          icon="partly-sunny-outline"
          compact
          onPress={weather.showSettings}
          style={styles.weatherButton}
        />
      )}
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
    maxWidth: 520,
    alignSelf: 'center',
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
  label: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  readout: { padding: spacing.sm, backgroundColor: '#101827E8', borderRadius: 10, maxWidth: '64%' },
  weatherButton: { alignSelf: 'flex-start' },
  progress: {
    alignItems: 'flex-end',
    flexShrink: 1,
    padding: spacing.sm,
    backgroundColor: '#101827E8',
    borderRadius: 10,
  },
  percent: { fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  scene: StyleSheet.absoluteFill,
  artwork: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  flag: { position: 'absolute', height: 22, borderLeftWidth: 2 },
  flagCloth: { width: 15, height: 8, borderTopRightRadius: 2, borderBottomRightRadius: 2 },
  checkpoint: { position: 'absolute', width: 2, height: 14 },
  checkpointPole: { width: 2, height: 14, backgroundColor: colors.text, borderRadius: 1 },
  checkpointPennant: {
    position: 'absolute',
    top: 0,
    width: 0,
    height: 0,
    borderTopWidth: 4,
    borderBottomWidth: 4,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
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
    fontSize: 14,
    backgroundColor: '#101827E8',
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginLeft: 'auto',
  },
  reached: { color: colors.success, fontWeight: '700', marginLeft: 0 },
});
