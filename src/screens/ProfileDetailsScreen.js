import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ActivityTrends from '../components/ActivityTrends';
import ProfileMedals from '../components/ProfileMedals';
import { useAuth } from '../context/AuthContext';
import { useProfileOverview } from '../hooks/useProfileOverview';
import { getProfileBadges } from '../utils/profileAchievements';
import { colors, spacing, typography, surfaces } from '../theme';

function MedalDetails({ uid }) {
  const { medals, countKnown, stats, statsError } = useProfileOverview(uid);
  const badges = getProfileBadges(stats);

  return (
    <>
      {statsError && <Text style={styles.detail}>Les données du profil sont partiellement indisponibles.</Text>}
      <ProfileMedals medals={medals} activityCountKnown={countKnown} />
      {badges.length > 0 && (
        <>
          <Text style={styles.title} accessibilityRole="header">
            Autres badges
          </Text>
          {badges.map(({ id, icon, label }) => (
            <Text key={id} style={styles.badge}>
              {icon} {label}
            </Text>
          ))}
        </>
      )}
    </>
  );
}

export default function ProfileDetailsScreen({ route }) {
  const { bottom } = useSafeAreaInsets();
  const { uid } = useAuth();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: spacing.md + bottom }]}>
      {route.params.section === 'medals' ? <MedalDetails uid={uid} /> : <ActivityTrends uid={uid} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.sm },
  title: { ...typography.section, color: colors.text },
  detail: { ...typography.detail, color: colors.muted },
  badge: { ...surfaces.card, ...typography.label, padding: spacing.md, color: colors.text, overflow: 'hidden' },
});
