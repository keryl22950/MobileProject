import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, FlatList, Alert } from 'react-native';
import Button from '../components/Button';
import ProfileAvatar from '../components/ProfileAvatar';
import { colors, spacing, typography } from '../theme';
import { useAuth } from '../context/AuthContext';
import { searchUsersByName, removeFriend, subscribeToFriends } from '../services/users';
import { sendFriendRequest } from '../services/friendRequests';

export default function FriendsScreen({ navigation }) {
  const { uid, displayName } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [friends, setFriends] = useState([]);
  const [sent, setSent] = useState([]);

  useEffect(() => {
    const unsubscribe = subscribeToFriends(uid, setFriends);
    return unsubscribe;
  }, [uid]);

  async function handleSearch() {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    try {
      const found = await searchUsersByName(query);
      setResults(found.filter((u) => u.id !== uid));
    } catch (err) {
      Alert.alert('Erreur', err.message);
    }
  }

  async function handleAdd(friendUid) {
    try {
      await sendFriendRequest({ uid, friendUid, displayName });
      setSent((previous) => [...previous, friendUid]);
    } catch (err) {
      Alert.alert('Erreur', err.message);
    }
  }

  function handleRemove(friend) {
    Alert.alert(
      `Retirer ${friend.displayName} ?`,
      'Le lien sera retiré de vos listes d’amis. Tu pourras envoyer une nouvelle demande.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Retirer',
          style: 'destructive',
          onPress: async () => {
            try {
              await removeFriend({ uid, friendUid: friend.id });
            } catch (err) {
              Alert.alert('Erreur', err.message);
            }
          },
        },
      ]
    );
  }

  const friendIds = friends.map((f) => f.id);

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>Rechercher un pseudo</Text>
      <View style={styles.searchRow}>
        <TextInput
          style={styles.input}
          placeholder="Pseudo..."
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={handleSearch}
        />
        <Button label="Rechercher des amis" onPress={handleSearch} icon="search-outline" iconOnly />
      </View>
      {results.length > 0 && (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ gap: spacing.sm, marginTop: spacing.sm }}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <ProfileAvatar uid={item.id} />
              <Text style={styles.name}>{item.displayName}</Text>
              {friendIds.includes(item.id) ? (
                <Text style={styles.already}>Déjà ami</Text>
              ) : sent.includes(item.id) ? (
                <Text style={styles.already}>Demande envoyée</Text>
              ) : (
                <Button
                  label="Ajouter en ami"
                  onPress={() => handleAdd(item.id)}
                  icon="add-outline"
                  variant="secondary"
                  compact
                />
              )}
            </View>
          )}
        />
      )}
      <Text style={[styles.sectionTitle, { marginTop: spacing.lg }]}>Mes amis</Text>
      <Text style={styles.already}>Appui long sur un ami pour le retirer</Text>
      <FlatList
        data={friends}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: spacing.sm }}
        ListEmptyComponent={<Text style={styles.empty}>Pas encore d'amis ajoutés.</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => navigation.navigate('FriendProfile', { friendUid: item.id, friendName: item.displayName })}
            onLongPress={() => handleRemove(item)}
          >
            <ProfileAvatar uid={item.id} />
            <Text style={styles.name}>{item.displayName}</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  sectionTitle: { ...typography.section, color: colors.text, marginBottom: spacing.sm },
  searchRow: { flexDirection: 'row', gap: spacing.sm },
  input: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: spacing.md,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  name: { color: colors.text, fontWeight: '600', flex: 1 },
  already: { color: colors.muted, fontSize: 12 },
  chevron: { color: colors.muted, fontSize: 18 },

  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.md },
});
