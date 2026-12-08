import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Button from '../components/Button';
import ProfileMedals from '../components/ProfileMedals';
import { useAuth } from '../context/AuthContext';
import { useProfileOverview } from '../hooks/useProfileOverview';
import { colors, spacing, typography, surfaces } from '../theme';
import { getProfileMedalHighlights } from '../utils/profileAchievements';

export default function ProfileScreen({ navigation }) {
  const { displayName, uid } = useAuth();
  const { activityCount, countKnown, streak, medals, statsError, feed } = useProfileOverview(uid);
  const highlights = getProfileMedalHighlights(medals);
  const countLabel = countKnown
    ? activityCount.toLocaleString('fr-FR')
    : activityCount > 0
      ? `≥ ${activityCount}`
      : '—';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.avatar}>
          <Ionicons name="person-outline" size={26} color={colors.primary} />
        </View>
        <Text style={styles.name} accessibilityRole="header">
          {displayName}
        </Text>
        <View style={styles.metrics}>
          <View style={styles.metric}>
            <Text style={styles.metricValue}>{countLabel}</Text>
            <Text style={styles.detail}>Activités</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricValue}>
              {streak.incomplete ? '≥ ' : ''}
              {feed.feed && !feed.error ? streak.count : '—'}
            </Text>
            <Text style={styles.detail}>Jours de suite</Text>
          </View>
        </View>
        <Button
          label="Mon compte"
          icon="settings-outline"
          variant="quiet"
          compact
          onPress={() => navigation.navigate('Account')}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Médailles
        </Text>
        {highlights.length ? (
          <ProfileMedals medals={highlights} activityCountKnown={countKnown} />
        ) : (
          <Text style={styles.detail}>
            {statsError
              ? 'Les médailles sont indisponibles pour le moment.'
              : 'Tes médailles apparaîtront ici au fil de tes activités.'}
          </Text>
        )}
        <Button
          label="Voir la collection"
          icon="medal-outline"
          variant="secondary"
          onPress={() => navigation.navigate('ProfileDetails', { section: 'medals' })}
        />
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Mon activité
        </Text>
        <Button
          label="Statistiques détaillées"
          icon="stats-chart-outline"
          variant="secondary"
          onPress={() => navigation.navigate('ProfileDetails', { section: 'stats' })}
        />
        <Button
          label="Historique complet"
          icon="time-outline"
          variant="secondary"
          onPress={() => navigation.navigate('ProfileHistory')}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.lg },
  hero: { ...surfaces.card, alignItems: 'center', padding: spacing.md, gap: spacing.sm },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  name: { ...typography.page, color: colors.text, textAlign: 'center' },
  metrics: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch' },
  metric: { flex: 1, alignItems: 'center', backgroundColor: colors.background, borderRadius: 12, padding: spacing.sm },
  metricValue: { ...typography.metric, color: colors.primary, textAlign: 'center' },
  detail: { ...typography.detail, color: colors.muted },
  section: { gap: spacing.sm },
  sectionTitle: { ...typography.section, color: colors.text },
});
