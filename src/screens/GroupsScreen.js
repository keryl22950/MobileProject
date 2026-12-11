import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMyGroups } from '../hooks/useMyGroups';
import Button from '../components/Button';
import SurfaceGradient from '../components/SurfaceGradient';
import { colors, spacing, surfaces, typography } from '../theme';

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
          <Button label="Créer un groupe" onPress={() => navigation.navigate('CreateGroup')} icon="add-outline" />
          <Button
            label="Rejoindre avec un code"
            onPress={() => navigation.navigate('JoinGroup')}
            variant="secondary"
            icon="key-outline"
          />
          {error && <Button label="Impossible de charger les groupes. Réessayer" onPress={retry} variant="quiet" />}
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
          <SurfaceGradient tone="card" />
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
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.sm },
  actions: { gap: spacing.sm, marginBottom: spacing.md },

  hint: { color: colors.muted, fontSize: 14 },
  card: {
    ...surfaces.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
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
  name: { ...typography.label, color: colors.text },
  pressed: { opacity: 0.8 },
});
