import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ProfileMedals from '../components/ProfileMedals';
import { useAuth } from '../context/AuthContext';
import { useProfileOverview } from '../hooks/useProfileOverview';
import { getProfileBadges } from '../utils/profileAchievements';
import { colors, spacing, typography, surfaces } from '../theme';

export default function ProfileDetailsScreen({ route }) {
  const { bottom } = useSafeAreaInsets();
  const { uid } = useAuth();
  const { medals, countKnown, stats, statsError } = useProfileOverview(uid);
  const badges = getProfileBadges(stats);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: spacing.md + bottom }]}>
      {statsError && <Text style={styles.detail}>Les données du profil sont partiellement indisponibles.</Text>}
      {route.params.section === 'medals' ? (
        <>
          <ProfileMedals medals={medals} activityCountKnown={countKnown} />
          {badges.length > 0 && (
            <>
              <Text style={styles.title} accessibilityRole="header">
                Autres badges
              </Text>
              {badges.map(({ id, icon, label }) => (
                <Text key={id} style={[styles.row, styles.label]}>
                  {icon} {label}
                </Text>
              ))}
            </>
          )}
        </>
      ) : (
        <>
          <Text style={styles.title} accessibilityRole="header">
            Accomplissements cumulés
          </Text>
          {!stats.length && !statsError && <Text style={styles.detail}>Aucune activité enregistrée.</Text>}
          {stats.map((item) => (
            <View style={styles.row} key={item.id}>
              <Text style={styles.icon}>{item.icon}</Text>
              <Text style={[styles.label, styles.grow]}>{item.label}</Text>
              <Text style={styles.value}>
                {(item.total || 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} {item.unit}
              </Text>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.sm },
  title: { ...typography.section, color: colors.text },
  detail: { ...typography.detail, color: colors.muted },
  row: { ...surfaces.card, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  grow: { flex: 1 },
  icon: { fontSize: 24 },
  label: { ...typography.label, color: colors.text },
  value: { ...typography.label, color: colors.primary, flexShrink: 1 },
});
