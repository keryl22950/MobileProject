import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Alert, ActivityIndicator } from 'react-native';
import PrimaryButton from '../components/PrimaryButton';
import { colors, spacing } from '../theme';
import { CHALLENGE_PRESETS, parseActivityValue } from '../data/presets';
import PresetPicker from '../components/PresetPicker';
import { useAuth } from '../context/AuthContext';
import { createChallenge } from '../services/challenges';

export default function CreateChallengeScreen({ navigation, route }) {
  const { groupId, eventId } = route.params;
  const { uid } = useAuth();
  const [selectedPreset, setSelectedPreset] = useState(CHALLENGE_PRESETS[0]);
  const [target, setTarget] = useState(String(CHALLENGE_PRESETS[0].defaultTarget));
  const [customName, setCustomName] = useState('');
  const [creating, setCreating] = useState(false);
  const isCustom = selectedPreset.id === 'custom';

  function handleSelectPreset(preset) {
    setSelectedPreset(preset);
    setTarget(String(preset.defaultTarget));
  }

  async function handleCreate() {
    const numericTarget = parseActivityValue(target, selectedPreset.unit);
    if (!numericTarget) {
      Alert.alert('Objectif invalide', 'Indique un objectif numérique supérieur à 0.');
      return;
    }
    if (isCustom && !customName.trim()) {
      Alert.alert('Nom manquant', 'Donne un nom à ton challenge personnalisé.');
      return;
    }

    setCreating(true);
    try {
      await createChallenge({
        groupId,
        eventId,
        createdBy: uid,
        presetId: selectedPreset.id,
        label: isCustom ? customName.trim() : selectedPreset.label,
        icon: selectedPreset.icon,
        unit: selectedPreset.unit,
        target: numericTarget,
      });
      navigation.goBack();
    } catch (err) {
      Alert.alert('Erreur', 'Impossible de créer le challenge : ' + err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.md, gap: spacing.lg }}>
      <PresetPicker selected={selectedPreset.id} onSelect={handleSelectPreset} allowCustom />

      {isCustom && (
        <View>
          <Text style={styles.sectionTitle}>Nom du challenge</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex : Nombre de pages de BD lues"
            placeholderTextColor={colors.muted}
            value={customName}
            onChangeText={setCustomName}
          />
        </View>
      )}

      <View>
        <Text style={styles.sectionTitle}>Objectif ({selectedPreset.unit})</Text>
        <TextInput style={styles.input} keyboardType="numeric" value={target} onChangeText={setTarget} />
      </View>

      <Text style={styles.hint}>La deadline de ce challenge est celle de l'événement.</Text>

      <PrimaryButton style={styles.createButton} onPress={handleCreate} disabled={creating}>
        {creating ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Text style={styles.createButtonText}>Créer le challenge</Text>
        )}
      </PrimaryButton>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  sectionTitle: { color: colors.text, fontSize: 15, fontWeight: '600', marginBottom: spacing.sm },
  input: {
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: spacing.md,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hint: { color: colors.muted, fontSize: 12 },
  createButton: { borderRadius: 12, paddingVertical: 16, alignItems: 'center' },
  createButtonText: { color: colors.onPrimary, fontWeight: '700', fontSize: 15 },
});
