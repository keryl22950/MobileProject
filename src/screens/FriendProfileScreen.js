import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import Button from '../components/Button';
import ProfileAvatar from '../components/ProfileAvatar';
import Screen from '../components/Screen';
import { colors, spacing } from '../theme';
import { useAuth } from '../context/AuthContext';
import { subscribeToFriendship, subscribeToUserStats } from '../services/users';

export default function FriendProfileScreen({ navigation, route }) {
  const { friendUid, friendName } = route.params;
  const { uid } = useAuth();
  const [stats, setStats] = useState([]);
  const [friendship, setFriendship] = useState(null);

  useEffect(() => {
    const unsubscribe = subscribeToUserStats(friendUid, setStats);
    return unsubscribe;
  }, [friendUid]);
  useEffect(() => subscribeToFriendship(uid, friendUid, (exists) => setFriendship(exists ? friendUid : null)), [uid, friendUid]);

  return (
    <Screen style={styles.container}>
      <View style={styles.header}>
        <ProfileAvatar uid={friendUid} size={72} />
        <Text style={styles.name}>{friendName}</Text>
      </View>
      {friendship === friendUid && (
        <Button
          label="Inviter à rejoindre un groupe"
          onPress={() => navigation.navigate('InviteFriend', { friendUid, friendName })}
          icon="person-add-outline"
          style={{ marginBottom: spacing.lg }}
        />
      )}
      <Text style={styles.sectionTitle}>Accomplissements</Text>
      {stats.length === 0 ? (
        <Text style={styles.empty}>Aucune activité enregistrée encore.</Text>
      ) : (
        <FlatList
          data={stats}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ gap: spacing.sm }}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.icon}>{item.icon}</Text>
              <Text style={styles.label}>{item.label}</Text>
              <Text style={styles.value}>
                {(item.total || 0).toFixed(1)} {item.unit}
              </Text>
            </View>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  header: { alignItems: 'center', marginBottom: spacing.lg },
  name: { color: colors.text, fontSize: 20, fontWeight: '700', marginTop: spacing.sm },

  sectionTitle: { color: colors.muted, fontSize: 13, marginBottom: spacing.sm, textTransform: 'uppercase' },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  icon: { fontSize: 24 },
  label: { color: colors.text, flex: 1, fontWeight: '600' },
  value: { color: colors.primary, fontWeight: '700' },
});
