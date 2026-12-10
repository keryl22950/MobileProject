import React, { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { avatarPresets, getAvatarPreset } from '../data/avatarPresets';
import { setProfileAvatar } from '../services/avatars';
import { colors, spacing, typography } from '../theme';
import AvatarArtwork from './AvatarArtwork';
import BottomSheet from './BottomSheet';
import Button from './Button';

function AvatarChoices({ currentPreset, save, dismiss }) {
  return (
    <>
      <View style={styles.options}>
        {avatarPresets.map(({ id, label }) => (
          <Pressable
            key={id}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ checked: currentPreset === id }}
            onPress={() => dismiss(() => save(id))}
            style={({ pressed }) => [styles.option, currentPreset === id && styles.selected, pressed && styles.pressed]}
          >
            <AvatarArtwork preset={id} size={64} />
            <Text style={styles.label}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Button
        label="Revenir à l’avatar par défaut"
        variant="quiet"
        disabled={!getAvatarPreset(currentPreset)}
        onPress={() => dismiss(() => save(null))}
      />
      <Button label="Fermer" variant="secondary" onPress={() => dismiss()} />
    </>
  );
}

export default function EditAvatar({ uid, currentPreset }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  async function save(preset) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await setProfileAvatar(uid, preset);
    } catch {
      Alert.alert('Avatar indisponible', 'Impossible d’enregistrer ton choix. Vérifie ta connexion.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        label="Modifier l’avatar"
        variant="quiet"
        icon="person-circle-outline"
        compact
        loading={busy}
        onPress={() => setOpen(true)}
      />
      {open && (
        <BottomSheet
          title="Choisir un avatar"
          content={AvatarChoices}
          contentProps={{ currentPreset, save }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    flexGrow: 1,
    minWidth: 100,
    padding: spacing.md,
    gap: spacing.sm,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  selected: { borderColor: colors.primary },
  pressed: { opacity: 0.72 },
  label: { ...typography.label, color: colors.text },
});
