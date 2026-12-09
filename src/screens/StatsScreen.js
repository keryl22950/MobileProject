import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import Screen from '../components/Screen';
import Button from '../components/Button';
import { colors, spacing, surfaces, typography } from '../theme';
import { readGroupTotals } from '../services/groupResults';
import { useAsyncResult } from '../hooks/useAsyncResult';

export default function StatsScreen({ route }) {
  const { groupId } = route.params;
  const [periods, setPeriods] = useState(60);
  const load = useCallback(() => readGroupTotals(groupId, new Date(), periods), [groupId, periods]);
  const { result, retry } = useAsyncResult(load);

  return (
    <Screen style={styles.screen}>
      <FlatList
        data={result?.data?.totals ?? []}
        keyExtractor={({ id }) => id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={<Text style={styles.detail}>Activités enregistrées dans les challenges du groupe.</Text>}
        ListEmptyComponent={
          !result ? (
            <ActivityIndicator color={colors.primary} accessibilityLabel="Calcul des cumuls" />
          ) : result.error ? (
            <>
              <Text style={styles.detail}>Cumuls indisponibles.</Text>
              <Button label="Réessayer" onPress={retry} />
            </>
          ) : (
            <Text style={styles.detail}>Aucune activité enregistrée sur les périodes consultées.</Text>
          )
        }
        ListFooterComponent={
          result?.data?.hasOlder ? (
            <View style={styles.footer}>
              <Text style={styles.detail}>Calcul sur les {periods} dernières périodes par événement.</Text>
              <Button
                label="Inclure les périodes plus anciennes"
                variant="secondary"
                onPress={() => setPeriods((value) => value + 60)}
              />
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.label}>
              {item.icon} {item.label}
            </Text>
            <Text style={styles.value}>
              {item.value.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} {item.unit}
            </Text>
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md },
  row: {
    ...surfaces.card,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  label: { ...typography.label, color: colors.text, flexShrink: 1 },
  value: { ...typography.label, color: colors.primary },
  detail: { ...typography.detail, color: colors.muted },
  footer: { gap: spacing.sm },
});
