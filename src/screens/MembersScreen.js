import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Alert } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, spacing } from '../theme';
import { useAuth } from '../context/AuthContext';
import { updateMemberRole, roleLabel } from '../services/groups';
import ProfileAvatar from '../components/ProfileAvatar';
import Button from '../components/Button';

export default function MembersScreen({ groupId, members, navigation }) {
  const { uid } = useAuth();
  const [changing, setChanging] = useState(null);
  const me = members.find((m) => m.id === uid);
  const isAdmin = me?.role === 'creator' || me?.role === 'admin';

  function openProfile(member) {
    if (member.id === uid) navigation.navigate('Main', { screen: 'Profile' });
    else navigation.navigate('FriendProfile', { friendUid: member.id, friendName: member.name });
  }

  function handleChangeRole(member) {
    const nextRole = member.role === 'admin' ? 'participant' : 'admin';
    Alert.alert(
      `${nextRole === 'admin' ? 'Promouvoir' : 'Rétrograder'} ${member.name}`,
      nextRole === 'admin'
        ? `${member.name} pourra créer et modifier des challenges.`
        : `${member.name} redeviendra simple participant.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Confirmer',
          onPress: async () => {
            setChanging(member.id);
            try {
              await updateMemberRole({ groupId, memberId: member.id, role: nextRole });
            } catch {
              Alert.alert('Rôle indisponible', 'Le changement de rôle a échoué. Vérifie ton accès au groupe.');
            } finally {
              setChanging(null);
            }
          },
        },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={members}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: spacing.sm }}
        renderItem={({ item }) => {
          const canManage = isAdmin && item.id !== uid && item.role !== 'creator';
          return (
            <View style={styles.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Voir le profil de ${item.name}, ${roleLabel(item.role)}`}
                style={({ pressed }) => [styles.profile, pressed && styles.pressed]}
                onPress={() => openProfile(item)}
              >
                <ProfileAvatar uid={item.id} />
                <View style={styles.identity}>
                  <Text style={styles.name}>
                    {item.name}
                    {item.id === uid ? ' (toi)' : ''}
                  </Text>
                  <Text style={styles.role}>{roleLabel(item.role)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.muted} accessible={false} />
              </Pressable>
              {canManage && (
                <Button
                  label={item.role === 'admin' ? 'Rétrograder' : 'Promouvoir'}
                  accessibilityLabel={`${item.role === 'admin' ? 'Rétrograder' : 'Promouvoir'} ${item.name}`}
                  variant="secondary"
                  compact
                  loading={changing === item.id}
                  disabled={changing !== null}
                  onPress={() => handleChangeRole(item)}
                />
              )}
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  profile: { flexDirection: 'row', flex: 1, minWidth: 140, minHeight: 48, alignItems: 'center', gap: spacing.sm },
  identity: { flex: 1, gap: spacing.xs },
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  role: { color: colors.muted, fontSize: 12 },
  pressed: { opacity: 0.72 },
});
