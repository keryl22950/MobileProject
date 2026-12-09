import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import FormScreen from '../components/FormScreen';
import releases from '../data/releaseNotes.json';
import { colors, spacing, surfaces, typography } from '../theme';

function ReleaseCard({ version, date, items, upcoming }) {
  const heading = version ? `Version ${version}` : 'Mise à jour proposée';
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        {upcoming && version ? `${heading} · Mise à jour proposée` : heading}
      </Text>
      {date && (
        <Text style={styles.date}>
          {new Date(date).toLocaleDateString('fr-FR', { dateStyle: 'long', timeZone: 'UTC' })}
        </Text>
      )}
      {!items.length && (
        <Text style={styles.detail}>Les notes de cette mise à jour ne sont pas encore disponibles.</Text>
      )}
      {items.map((item, index) => (
        <Text key={index} style={styles.detail}>
          • {item}
        </Text>
      ))}
    </View>
  );
}

export default function ReleaseNotesScreen({ route }) {
  const upcoming = route.params?.upcoming;
  const history = upcoming?.items.length ? releases.filter((entry) => entry.version !== upcoming.version) : releases;
  return (
    <FormScreen>
      {upcoming && <ReleaseCard {...upcoming} upcoming />}
      {history.map((entry) => (
        <ReleaseCard key={entry.version} {...entry} />
      ))}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  card: { ...surfaces.card, padding: spacing.md, gap: spacing.sm },
  title: { ...typography.section, color: colors.text },
  date: { ...typography.detail, color: colors.muted },
  detail: { ...typography.detail, color: colors.text, lineHeight: 21 },
});
