import React, { useState } from 'react';
import Button from './Button';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { profileMedalArtwork } from '../data/profileMedalArtwork';
import { colors, spacing } from '../theme';

const formatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

function amount(value, unit) {
  return `${formatter.format(value)} ${unit ?? (value === 1 ? 'activité' : 'activités')}`;
}

export default function ProfileMedals({ medals, activityCountKnown }) {
  const reduced = useReducedMotion();
  const [selectedId, setSelectedId] = useState(null);
  const selected = medals.find(({ id }) => id === selectedId);
  const close = () => setSelectedId(null);

  return (
    <>
      <View style={styles.grid}>
        {medals.map((medal) => {
          const current = medal.earned ?? medal.next;
          return (
            <Pressable
              key={medal.id}
              accessibilityRole="button"
              onPress={() => setSelectedId(medal.id)}
              style={styles.card}
            >
              <Image
                source={profileMedalArtwork[medal.id][current.id]}
                style={[styles.medal, !medal.earned && styles.locked]}
                accessible={false}
                resizeMode="contain"
              />
              <Text style={styles.title}>{medal.label}</Text>
              <Text style={styles.level}>{medal.earned?.name ?? 'À débloquer'}</Text>
              <Text style={styles.details}>
                {medal.id === 'activites' && !activityCountKnown && medal.total > 0 ? 'Au moins ' : ''}
                {amount(medal.total, medal.unit)}
              </Text>
              <Text style={styles.details}>
                {medal.next
                  ? `${medal.next.name} à ${amount(medal.next.target, medal.unit)}`
                  : 'Tous les niveaux atteints'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {selected && (
        <Modal transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={close}>
          <View style={styles.overlay}>
            <View style={styles.dialog} accessibilityViewIsModal>
              <View style={styles.dialogHeader}>
                <Text accessibilityRole="header" style={styles.title}>
                  {selected.label}
                </Text>
                <Button label="Fermer" variant="quiet" compact onPress={close} />
              </View>
              <ScrollView style={styles.levelScroll} contentContainerStyle={styles.levels}>
                {selected.levels.map((level) => (
                  <View key={level.id} style={[styles.levelRow, level.id === selected.earned?.id && styles.current]}>
                    <Image
                      source={profileMedalArtwork[selected.id][level.id]}
                      style={[styles.levelImage, !level.unlocked && styles.locked]}
                      accessible={false}
                      resizeMode="contain"
                    />
                    <View style={styles.levelText}>
                      <Text style={styles.title}>{level.name}</Text>
                      <Text style={styles.details}>{amount(level.target, selected.unit)}</Text>
                    </View>
                    <Text style={[styles.details, level.unlocked && styles.earned]}>
                      {level.unlocked ? 'Obtenu' : level.id === selected.next?.id ? 'Prochain' : 'Verrouillé'}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  card: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 105,
    alignItems: 'center',
    padding: spacing.sm,
    gap: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  medal: { width: 65, height: 72 },
  locked: { opacity: 0.38 },
  title: { color: colors.text, fontWeight: '700', fontSize: 15 },
  level: { color: colors.primary, fontWeight: '700' },
  details: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  overlay: {
    flex: 1,
    padding: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0A101BCD',
  },
  dialog: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '85%',
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  dialogHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  levelScroll: { flexShrink: 1 },
  levels: { gap: spacing.sm },
  levelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: 8,
    backgroundColor: colors.card,
  },
  levelImage: { width: 34, height: 38 },
  levelText: { flex: 1, alignItems: 'flex-start' },
  current: { borderWidth: 1, borderColor: colors.primary },
  earned: { color: colors.success },
});
