import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMyGroups } from '../hooks/useMyGroups';
import PrimaryButton from '../components/PrimaryButton';
import { colors, spacing } from '../theme';

export default function GroupsScreen({ navigation }) {
  const { groups, loading, error, retry } = useMyGroups();
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={groups}
      keyExtractor={({ id }) => id}
      ListHeaderComponent={
        <View style={styles.actions}>
          <PrimaryButton style={styles.create} onPress={() => navigation.navigate('CreateGroup')}>
            <Text style={styles.createLabel}>+ Créer un groupe</Text>
          </PrimaryButton>
          <Pressable style={styles.join} accessibilityRole="button" onPress={() => navigation.navigate('JoinGroup')}>
            <Text style={styles.joinLabel}>Rejoindre avec un code</Text>
          </Pressable>
          {error && (
            <Pressable style={styles.join} accessibilityRole="button" onPress={retry}>
              <Text style={styles.joinLabel}>Impossible de charger les groupes. Réessayer</Text>
            </Pressable>
          )}
        </View>
      }
      ListEmptyComponent={
        !error && (
          <Text style={styles.hint}>
            {loading ? 'Chargement des groupes…' : 'Crée un groupe ou rejoins celui de tes proches.'}
          </Text>
        )
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          onPress={() => navigation.navigate('Group', { groupId: item.id })}
        >
          <View style={styles.icon}>
            <Ionicons name="people-outline" size={22} color={colors.primary} />
          </View>
          <View style={styles.info}>
            <Text style={styles.name}>{item.name}</Text>
            <Text style={styles.hint}>{item.memberIds?.length ?? 0} membre(s)</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.sm },
  actions: { gap: spacing.sm, marginBottom: spacing.md },
  create: { padding: spacing.md, borderRadius: 12, alignItems: 'center' },
  createLabel: { color: colors.onPrimary, fontSize: 16, fontWeight: '700' },
  join: { minHeight: 48, padding: spacing.sm, justifyContent: 'center', alignItems: 'center' },
  joinLabel: { color: colors.primary, textAlign: 'center', fontWeight: '700' },
  hint: { color: colors.muted, fontSize: 14 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.card,
    borderRadius: 14,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  info: { flex: 1 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.8 },
});
