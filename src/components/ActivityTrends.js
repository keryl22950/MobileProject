import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Button from './Button';
import { useActivityTrends } from '../hooks/useActivityTrends';
import { activityPeriods, chartActivities, dailyActivitySeries } from '../utils/activityTrends';
import { colors, controls, spacing, surfaces, typography } from '../theme';

const formatNumber = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const fullDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' });

function Choices({ label, options, value, onChange }) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={styles.choices}>
      {options.map((option) => (
        <Pressable
          key={option.value}
          accessibilityRole="tab"
          accessibilityState={{ selected: option.value === value }}
          onPress={() => onChange(option.value)}
          style={({ pressed }) => [
            styles.choice,
            option.value === value && styles.choiceSelected,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.choiceLabel, option.value === value && styles.choiceLabelSelected]}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function DailyChart({ series, unit }) {
  const [selectedKey, setSelectedKey] = useState(null);
  const [plotWidth, setPlotWidth] = useState(0);
  const measured = series.filter(({ value }) => value !== null);
  if (!measured.length) return <Text style={styles.detail}>Aucune donnée sur cette période.</Text>;

  const latest = measured.at(-1);
  const index = series.findIndex(({ key }) => key === (selectedKey ?? latest.key));
  const selectedIndex = index < 0 ? series.indexOf(latest) : index;
  const selected = series[selectedIndex];
  const max = Math.max(...measured.map(({ value }) => value));
  const average = measured.reduce((sum, { value }) => sum + value, 0) / measured.length;
  const formatValue = (value) => `${formatNumber.format(unit === 'pas' ? Math.round(value) : value)} ${unit}`;
  const selectedValue = selected.value === null ? 'Aucune donnée' : formatValue(selected.value);

  function move(delta) {
    const day = series[selectedIndex + delta];
    if (day) setSelectedKey(day.key);
  }

  return (
    <>
      <View style={styles.dayRow}>
        <View style={styles.day}>
          <Text style={styles.detail}>{fullDate.format(selected.date)}</Text>
          <Text style={styles.metric} accessibilityLiveRegion="polite">
            {selectedValue}
          </Text>
        </View>
        <View style={styles.dayActions}>
          <Button
            iconOnly
            compact
            variant="quiet"
            icon="chevron-back"
            label="Jour précédent"
            disabled={selectedIndex === 0}
            onPress={() => move(-1)}
          />
          <Button
            iconOnly
            compact
            variant="quiet"
            icon="chevron-forward"
            label="Jour suivant"
            disabled={selectedIndex === series.length - 1}
            onPress={() => move(1)}
          />
        </View>
      </View>
      <Text style={styles.scale}>{formatValue(max)}</Text>
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel="Graphique par jour"
        accessibilityValue={{ text: `${fullDate.format(selected.date)}, ${selectedValue}` }}
        accessibilityActions={[
          { name: 'decrement', label: 'Jour précédent' },
          { name: 'increment', label: 'Jour suivant' },
        ]}
        onAccessibilityAction={({ nativeEvent }) => move(nativeEvent.actionName === 'increment' ? 1 : -1)}
        onLayout={({ nativeEvent }) => setPlotWidth(nativeEvent.layout.width)}
        onPress={({ nativeEvent }) => {
          if (!plotWidth) return;
          const next = Math.min(
            series.length - 1,
            Math.max(0, Math.floor((nativeEvent.locationX / plotWidth) * series.length))
          );
          setSelectedKey(series[next].key);
        }}
        style={styles.plot}
      >
        <View style={styles.grid} pointerEvents="none" />
        <View
          style={styles.bars}
          pointerEvents="none"
          accessible={false}
          importantForAccessibility="no-hide-descendants"
        >
          {series.map((point) => (
            <View
              key={point.key}
              style={[
                styles.slot,
                series.length === 7 && styles.spacedSlot,
                point.key === selected.key && styles.selectedSlot,
              ]}
            >
              {point.value !== null && (
                <View
                  style={[
                    styles.bar,
                    { height: `${max === 0 ? 0 : (100 * point.value) / max}%` },
                    point.key === selected.key && styles.selectedBar,
                  ]}
                />
              )}
            </View>
          ))}
        </View>
      </Pressable>
      <View style={styles.axis}>
        <Text style={styles.scale}>{shortDate.format(series[0].date)}</Text>
        <Text style={styles.scale}>{shortDate.format(series.at(-1).date)}</Text>
      </View>
      <Text style={styles.detail}>
        Moyenne de {formatValue(average)} sur {measured.length}{' '}
        {measured.length === 1 ? 'jour renseigné' : 'jours renseignés'}.
      </Text>
    </>
  );
}

const periodChoices = activityPeriods.map(({ days, label }) => ({ value: days, label }));
const activityChoices = chartActivities.map(({ id, label }) => ({ value: id, label }));

export default function ActivityTrends({ uid }) {
  const [days, setDays] = useState(7);
  const [activityId, setActivityId] = useState('steps');
  const { window, result, retry } = useActivityTrends(uid, days);
  const activity = chartActivities.find(({ id }) => id === activityId);
  const series = useMemo(
    () => (result?.items ? dailyActivitySeries(result.items, activity, window) : []),
    [result, activity, window]
  );

  return (
    <View style={styles.container}>
      <Choices label="Activité" options={activityChoices} value={activityId} onChange={setActivityId} />
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          {activity.label} par jour
        </Text>
        <Choices label="Période" options={periodChoices} value={days} onChange={setDays} />
        {!result ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Chargement du graphique" />
        ) : result.error ? (
          <>
            <Text style={styles.detail}>Impossible de charger le graphique.</Text>
            <Button label="Réessayer" variant="secondary" onPress={retry} />
          </>
        ) : (
          <DailyChart key={`${activityId}/${window.start.getTime()}`} series={series} unit={activity.unit} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  card: { ...surfaces.card, padding: spacing.md, gap: spacing.sm },
  title: { ...typography.section, color: colors.text },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    borderRadius: controls.radius,
    backgroundColor: colors.background,
  },
  choice: {
    flexGrow: 1,
    minHeight: controls.touchTarget,
    minWidth: controls.touchTarget,
    padding: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: controls.radius,
    borderWidth: 1,
    borderColor: colors.border,
  },
  choiceSelected: { backgroundColor: colors.card, borderColor: colors.primary },
  choiceLabel: { ...typography.detail, fontWeight: '700', color: colors.muted, textAlign: 'center' },
  choiceLabelSelected: { color: colors.primary },
  pressed: { opacity: 0.8 },
  detail: { ...typography.detail, color: colors.muted },
  dayRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  day: { flexGrow: 1, flexShrink: 1, gap: spacing.xs },
  dayActions: { flexDirection: 'row' },
  metric: { ...typography.metric, color: colors.text },
  scale: { ...typography.detail, color: colors.muted },
  plot: { height: 110, backgroundColor: colors.background, borderRadius: spacing.xs, overflow: 'hidden' },
  grid: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  bars: { flex: 1, flexDirection: 'row' },
  slot: { flex: 1, justifyContent: 'flex-end' },
  spacedSlot: { marginHorizontal: spacing.xs },
  selectedSlot: { backgroundColor: colors.border },
  bar: { minHeight: 2, backgroundColor: colors.primary },
  selectedBar: { backgroundColor: colors.text },
  axis: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs },
});
