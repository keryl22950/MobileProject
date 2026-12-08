import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography, surfaces } from '../theme';

export default function ActivityRow({ item, showTime = false }) {
  const timestamp = item.createdAt;
  const date = timestamp?.toDate?.() ?? (timestamp ? new Date(timestamp) : null);
  const formattedDate =
    date && Number.isFinite(date.getTime())
      ? date.toLocaleString('fr-FR', { dateStyle: 'medium', ...(showTime && { timeStyle: 'short' }) })
      : null;

  return (
    <View style={styles.row}>
      <View style={styles.icon}>
        <Text style={styles.symbol}>{item.icon}</Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.label}>{item.label || 'Activité'}</Text>
        {formattedDate && <Text style={styles.date}>{formattedDate}</Text>}
      </View>
      <Text style={styles.value}>
        {item.value?.toLocaleString('fr-FR')} {item.unit}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { ...surfaces.card, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbol: { fontSize: 20 },
  info: { flex: 1 },
  label: { ...typography.label, color: colors.text },
  date: { ...typography.detail, color: colors.muted },
  value: { ...typography.label, color: colors.primary, flexShrink: 1 },
});
