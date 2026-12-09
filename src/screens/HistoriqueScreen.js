import React, { useEffect, useState } from 'react';
import { AppState, View, Text, StyleSheet, SectionList, Pressable } from 'react-native';
import Screen from '../components/Screen';
import Button from '../components/Button';
import { colors, spacing, surfaces, typography } from '../theme';
import { subscribeToEvents } from '../services/events';
import { historySections } from '../utils/groupResults';

export default function HistoriqueScreen({ navigation, route }) {
  const { groupId } = route.params;
  const [events, setEvents] = useState(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [recurring, setRecurring] = useState(false);
  const [limit, setLimit] = useState(15);

  useEffect(() => subscribeToEvents(groupId, setEvents, () => setFailed(true)), [groupId]);
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 30000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, []);

  const sections = historySections(events ?? [], recurring, now, limit);
  return (
    <Screen style={styles.screen}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {[false, true].map((value) => (
          <Pressable
            key={String(value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: recurring === value }}
            style={[styles.tab, recurring === value && styles.selected]}
            onPress={() => {
              setRecurring(value);
              setLimit(15);
            }}
          >
            <Text style={styles.label}>{value ? 'Récurrents' : 'Ponctuels'}</Text>
          </Pressable>
        ))}
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.periodKey}
        contentContainerStyle={styles.content}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          <Text style={styles.detail}>
            {failed
              ? 'Historique indisponible.'
              : events
                ? 'Aucun résultat dans cette catégorie.'
                : 'Chargement des résultats…'}
          </Text>
        }
        ListFooterComponent={
          sections.some(({ hasOlder }) => hasOlder) ? (
            <Button label="Voir plus de périodes" variant="quiet" onPress={() => setLimit((value) => value + 15)} />
          ) : null
        }
        renderSectionHeader={({ section }) => (
          <Text style={styles.title} accessibilityRole="header">
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            style={styles.row}
            onPress={() =>
              navigation.navigate('EventHistory', {
                groupId,
                eventId: item.eventId,
                periodKey: item.periodKey,
              })
            }
          >
            <View style={styles.grow}>
              <Text style={styles.label}>{item.label}</Text>
              <Text style={styles.detail}>Terminé le {item.end.toLocaleDateString('fr-FR')}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  tabs: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  tab: {
    ...surfaces.card,
    flex: 1,
    minHeight: 48,
    padding: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  selected: { borderColor: colors.primary },
  content: { padding: spacing.md, gap: spacing.sm },
  title: { ...typography.section, color: colors.text, marginTop: spacing.sm },
  row: { ...surfaces.card, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  grow: { flex: 1 },
  detail: { ...typography.detail, color: colors.muted },
  label: { ...typography.label, color: colors.text },
  chevron: { color: colors.primary, fontSize: 24 },
});
