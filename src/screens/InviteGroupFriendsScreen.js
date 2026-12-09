import React, { useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import Button from '../components/Button';
import ProfileAvatar from '../components/ProfileAvatar';
import Screen from '../components/Screen';
import { useAuth } from '../context/AuthContext';
import { subscribeToGroup } from '../services/groups';
import { subscribeToFriends } from '../services/users';
import { sendGroupInvitation } from '../services/groupInvitations';
import { colors, spacing, surfaces, typography } from '../theme';

export default function InviteGroupFriendsScreen({ route }) {
  const { groupId } = route.params;
  const { uid, displayName } = useAuth();
  const [group, setGroup] = useState(null);
  const [friends, setFriends] = useState(null);
  const [failed, setFailed] = useState(false);
  const [sent, setSent] = useState({});
  useEffect(
    () =>
      subscribeToGroup(
        groupId,
        setGroup,
        () => setFailed(true),
        () => setFailed(true)
      ),
    [groupId]
  );
  useEffect(() => subscribeToFriends(uid, setFriends, () => setFailed(true)), [uid]);

  const eligible = (group && friends?.filter(({ id }) => !group.memberIds.includes(id))) || [];
  async function invite(friendUid) {
    try {
      await sendGroupInvitation({ friendUid, group, senderId: uid, senderName: displayName });
      setSent((previous) => ({ ...previous, [friendUid]: true }));
    } catch (error) {
      Alert.alert('Invitation indisponible', error.message);
    }
  }

  return (
    <Screen style={styles.screen}>
      <FlatList
        data={eligible}
        keyExtractor={({ id }) => id}
        contentContainerStyle={styles.content}
        ListEmptyComponent={
          <Text style={styles.detail}>
            {failed
              ? 'Amis ou groupe indisponibles.'
              : group && friends
                ? 'Aucun autre ami à inviter.'
                : 'Chargement des amis…'}
          </Text>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <ProfileAvatar uid={item.id} />
            <Text style={styles.name}>{item.displayName}</Text>
            <Button
              compact
              variant="secondary"
              disabled={sent[item.id]}
              label={sent[item.id] ? 'Envoyée' : 'Inviter'}
              onPress={() => invite(item.id)}
            />
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.sm },
  row: { ...surfaces.card, padding: spacing.sm, gap: spacing.sm, flexDirection: 'row', alignItems: 'center' },
  name: { ...typography.label, flex: 1, color: colors.text },
  detail: { ...typography.detail, color: colors.muted },
});
