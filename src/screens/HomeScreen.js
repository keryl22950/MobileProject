import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Alert, Platform } from 'react-native';
import { colors, spacing } from '../theme';
import { useAuth } from '../context/AuthContext';
import { subscribeToMyGroups, leaveGroup } from '../services/groups';
import Screen from '../components/Screen';
import PendingActivities from '../components/PendingActivities';
import AppUpdateBanner from '../components/AppUpdateBanner';
import GroupInvitations from '../components/GroupInvitations';
import RecentActivitySummary from '../components/RecentActivitySummary';
import PrimaryButton from '../components/PrimaryButton';

export default function HomeScreen({ navigation }) {
  const { uid, displayName } = useAuth();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!uid) return;
    const unsubscribe = subscribeToMyGroups(
      uid,
      (data) => {
        setGroups(data);
        setLoading(false);
      },
      () => {
        setLoadFailed(true);
        setLoading(false);
      }
    );
    return unsubscribe;
  }, [uid]);

  function handleLongPressGroup(item) {
    Alert.alert(
      `Quitter "${item.name}" ?`,
      'Si tu es le créateur du groupe, un autre admin (ou à défaut un participant) reprendra automatiquement ce rôle. Si tu es la dernière personne du groupe, il sera entièrement supprimé.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Quitter',
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveGroup({ groupId: item.id, uid });
            } catch (err) {
              Alert.alert('Erreur', err.message);
            }
          },
        },
      ]
    );
  }

  return (
    <Screen style={styles.container}>
      <View style={styles.topRow}>
        <Text style={styles.title}>Mes groupes</Text>
        <Pressable onPress={() => navigation.navigate('Profile')}>
          <Text style={styles.profileIcon}>👤</Text>
        </Pressable>
      </View>

      <PrimaryButton style={styles.quickLogButton} onPress={() => navigation.navigate('QuickLog')}>
        <Text style={[styles.buttonText, styles.primaryLabel]}>⚡ Enregistrer une activité</Text>
      </PrimaryButton>

      {Platform.OS === 'android' && (
        <Pressable style={styles.watchButton} onPress={() => navigation.navigate('ImportHealthConnect')}>
          <Text style={styles.buttonText}>⌚ Importer depuis ma montre</Text>
        </Pressable>
      )}

      {uid && <AppUpdateBanner />}
      {uid && <RecentActivitySummary key={`summary-${uid}`} uid={uid} userName={displayName} />}
      {uid && <PendingActivities key={uid} uid={uid} />}

      <FlatList
        data={groups}
        ListHeaderComponent={uid ? <GroupInvitations key={uid} navigation={navigation} /> : null}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: spacing.md, marginTop: spacing.md }}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {loading
              ? 'Chargement...'
              : loadFailed
                ? 'Impossible de charger tes groupes. Vérifie ta connexion.'
                : "Tu ne fais partie d'aucun groupe pour l'instant.\nCrées-en un ou rejoins celui de tes proches !"}
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => navigation.navigate('Group', { groupId: item.id })}
            onLongPress={() => handleLongPressGroup(item)}
          >
            <Text style={styles.cardIcon}>👥</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text style={styles.cardSubtitle}>
                {(item.memberIds || []).length} membres · Code {item.inviteCode}
              </Text>
            </View>
          </Pressable>
        )}
      />

      <View style={styles.actions}>
        <PrimaryButton style={styles.button} onPress={() => navigation.navigate('CreateGroup')}>
          <Text style={[styles.buttonText, styles.primaryLabel]}>+ Créer un groupe</Text>
        </PrimaryButton>
        <Pressable style={[styles.button, styles.buttonSecondary]} onPress={() => navigation.navigate('JoinGroup')}>
          <Text style={styles.buttonText}>Rejoindre avec un code</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.text, fontSize: 20, fontWeight: '700' },
  profileIcon: { fontSize: 26 },
  quickLogButton: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.xl },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: spacing.md,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardIcon: { fontSize: 32 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
  cardSubtitle: { color: colors.muted, fontSize: 13, marginTop: 2 },
  actions: { gap: spacing.sm, marginTop: spacing.md },
  button: { paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  buttonSecondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  buttonText: { color: colors.text, fontWeight: '600', fontSize: 15 },
  primaryLabel: { color: colors.onPrimary },
  watchButton: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
});
