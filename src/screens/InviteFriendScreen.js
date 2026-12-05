import React, { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text } from 'react-native';
import Screen from '../components/Screen';
import { useAuth } from '../context/AuthContext';
import { sendGroupInvitation } from '../services/groupInvitations';
import { subscribeToMyGroups } from '../services/groups';
import { colors, spacing } from '../theme';

export default function InviteFriendScreen({ navigation, route }) {
  const { friendUid, friendName } = route.params;
  const { uid, displayName } = useAuth();
  const [groups, setGroups] = useState([]);
  const [status, setStatus] = useState('loading');
  const [sending, setSending] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    return subscribeToMyGroups(
      uid,
      (entries) => {
        setGroups(entries.filter((group) => group.inviteCode && !group.memberIds.includes(friendUid)));
        setStatus('ready');
      },
      () => setStatus('error')
    );
  }, [uid, friendUid]);

  async function invite(group) {
    if (lock.current) return;
    lock.current = true;
    setSending(true);
    try {
      await sendGroupInvitation({ friendUid, group, senderId: uid, senderName: displayName });
      navigation.goBack();
      Alert.alert('Invitation envoyée', `${friendName} la verra à l’accueil de ChallengeApp.`);
    } catch (error) {
      Alert.alert('Impossible d’envoyer l’invitation', error.message);
    } finally {
      lock.current = false;
      setSending(false);
    }
  }

  const empty =
    status === 'loading'
      ? 'Chargement des groupes…'
      : status === 'error'
        ? 'Impossible de charger tes groupes.'
        : 'Aucun groupe disponible pour cet ami.';
  return (
    <Screen style={styles.container}>
      <Text style={styles.title}>Inviter {friendName}</Text>
      <FlatList
        data={groups}
        keyExtractor={(group) => group.id}
        contentContainerStyle={{ gap: spacing.sm }}
        ListEmptyComponent={<Text style={styles.empty}>{empty}</Text>}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" disabled={sending} onPress={() => invite(item)} style={styles.row}>
            <Text style={styles.group}>{item.name}</Text>
            <Text style={styles.action}>Inviter</Text>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md },
  title: { color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: spacing.md },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    gap: spacing.md,
  },
  group: { color: colors.text, flex: 1, fontWeight: '600' },
  action: { color: colors.primary, fontWeight: '700' },
});
