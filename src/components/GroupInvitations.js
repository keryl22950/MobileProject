import React, { useEffect, useRef, useState } from 'react';
import Button from './Button';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import {
  acceptGroupInvitation,
  dismissGroupInvitation,
  subscribeToGroupInvitations,
} from '../services/groupInvitations';
import { colors, spacing } from '../theme';

export default function GroupInvitations({ navigation }) {
  const { uid, displayName } = useAuth();
  const [invitations, setInvitations] = useState([]);
  const [busy, setBusy] = useState(null);
  const lock = useRef(false);

  useEffect(() => subscribeToGroupInvitations(uid, setInvitations), [uid]);

  async function respond(invitation, accept) {
    if (lock.current) return;
    lock.current = true;
    setBusy(invitation.id);
    try {
      if (accept) {
        const groupId = await acceptGroupInvitation({ uid, userName: displayName, invitation });
        navigation.navigate('Group', { groupId });
      } else {
        await dismissGroupInvitation(uid, invitation.id);
      }
    } catch (error) {
      Alert.alert('Impossible de traiter l’invitation', error.message);
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }

  if (!invitations.length) return null;
  return (
    <View style={styles.list}>
      <Text style={styles.title}>Invitations</Text>
      {invitations.map((invitation) => (
        <View key={invitation.id} style={styles.card}>
          <Text style={styles.name}>{invitation.groupName}</Text>
          <Text style={styles.sender}>Invitation de {invitation.senderName}</Text>
          <View style={styles.actions}>
            <Button
              label="Ignorer"
              onPress={() => respond(invitation, false)}
              disabled={!!busy}
              variant="quiet"
              compact
            />
            <Button
              label="Rejoindre"
              compact
              loading={busy === invitation.id}
              disabled={!!busy}
              onPress={() => respond(invitation, true)}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  title: { color: colors.text, fontWeight: '700' },
  card: {
    padding: spacing.md,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  name: { color: colors.text, fontWeight: '700' },
  sender: { color: colors.muted },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.md, marginTop: spacing.sm },
});
