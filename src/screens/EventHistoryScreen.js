import React, { useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import Screen from '../components/Screen';
import Button from '../components/Button';
import ProgressTrack from '../components/ProgressTrack';
import GroupChatButton from '../components/GroupChatButton';
import { colors, spacing, surfaces, typography } from '../theme';
import { useAsyncResult } from '../hooks/useAsyncResult';
import { readPeriodResults } from '../services/groupResults';

const format = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

export default function EventHistoryScreen({ navigation, route }) {
  const { groupId, eventId, periodKey } = route.params;
  const load = useCallback(() => readPeriodResults(groupId, eventId, periodKey), [groupId, eventId, periodKey]);
  const { result, retry } = useAsyncResult(load);

  if (!result?.data) {
    return (
      <Screen style={[styles.screen, styles.content]}>
        {result?.error ? (
          <>
            <Text style={styles.detail}>Résultats indisponibles pour le moment.</Text>
            <Button label="Réessayer" onPress={retry} />
          </>
        ) : (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Chargement des résultats" />
        )}
      </Screen>
    );
  }

  const { name, start, end, results } = result.data;
  return (
    <Screen style={styles.screen}>
      <FlatList
        data={results}
        keyExtractor={({ id }) => id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              {name}
            </Text>
            <Text style={styles.detail}>
              {start.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })} au{' '}
              {end.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}
            </Text>
            <GroupChatButton navigation={navigation} groupId={groupId} />
          </View>
        }
        ListEmptyComponent={<Text style={styles.detail}>Aucun challenge disponible pour cette période.</Text>}
        renderItem={({ item }) => {
          const winners = item.ranking.filter(({ rank, score }) => rank === 1 && score > 0);
          return (
            <Pressable
              accessibilityRole="button"
              style={styles.card}
              onPress={() =>
                navigation.navigate('Challenge', {
                  groupId,
                  eventId,
                  challengeId: item.id,
                  periodKey,
                  readOnly: true,
                  periodEnd: end.toISOString(),
                })
              }
            >
              <Text style={styles.label}>
                {item.icon} {item.label}
              </Text>
              {item.target != null && <ProgressTrack percent={item.pct} />}
              <Text style={styles.detail}>
                {format.format(item.sum)} {item.unit}
                {item.target == null
                  ? ' · Objectif historique indisponible'
                  : ` sur ${format.format(item.target)} · ${item.reached ? 'Objectif atteint' : item.pct + ' %'}`}
              </Text>
              {winners.length > 0 && (
                <Text style={styles.detail}>
                  {winners.length === 1 ? 'En tête' : 'Ex æquo en tête'} · {winners.map(({ name }) => name).join(', ')}
                </Text>
              )}
              <Text style={styles.link}>Voir le classement</Text>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md },
  header: { gap: spacing.xs },
  title: { ...typography.page, color: colors.text },
  card: { ...surfaces.card, padding: spacing.md, gap: spacing.sm },
  label: { ...typography.label, color: colors.text },
  detail: { ...typography.detail, color: colors.muted },
  link: { ...typography.label, color: colors.primary },
});
