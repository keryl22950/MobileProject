import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, Alert, ActivityIndicator, Switch } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import Button from '../components/Button';
import FormScreen from '../components/FormScreen';
import { colors, spacing, switchTrackColors } from '../theme';
import { DURATION_PRESETS, RECURRENCE_PRESETS } from '../data/presets';
import { useAuth } from '../context/AuthContext';
import { createEvent, updateEvent, subscribeToEvent } from '../services/events';

export default function CreateEventScreen({ navigation, route }) {
  const { groupId, eventId } = route.params;
  const isEditing = !!eventId;
  const { uid } = useAuth();

  const [name, setName] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState(DURATION_PRESETS[1]);
  const [selectedRecurrence, setSelectedRecurrence] = useState(RECURRENCE_PRESETS[1]);
  const [customHours, setCustomHours] = useState('');
  const [startDate, setStartDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(!isEditing);
  const [dynamicTarget, setDynamicTarget] = useState(false);
  const [adaptStep, setAdaptStep] = useState(10);

  useEffect(() => {
    if (!isEditing) return;
    const unsubscribe = subscribeToEvent(groupId, eventId, (g) => {
      setName(g.name);
      setRecurring(g.recurring);
      setDynamicTarget(!!g.dynamicTarget); // ← ajouté
      setAdaptStep(g.adaptStep ?? 10); // ← ajouté
      if (g.recurring) {
        const preset = RECURRENCE_PRESETS.find((p) => p.hours === g.recurrenceHours);
        if (preset) setSelectedRecurrence(preset);
        else {
          setSelectedRecurrence(RECURRENCE_PRESETS[RECURRENCE_PRESETS.length - 1]);
          setCustomHours(String(g.recurrenceHours));
        }
      } else {
        const preset = DURATION_PRESETS.find((p) => p.hours === g.durationHours);
        if (preset) setSelectedDuration(preset);
        else {
          setSelectedDuration(DURATION_PRESETS[DURATION_PRESETS.length - 1]);
          setCustomHours(String(g.durationHours));
        }
      }
      setLoaded(true);
    });
    return unsubscribe;
  }, [isEditing, groupId, eventId]);

  function resolveHours(preset) {
    return preset.hours ?? Number(customHours);
  }

  function handleDateChange(event, selected) {
    setShowDatePicker(false);
    if (selected) {
      const merged = new Date(startDate);
      merged.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
      setStartDate(merged);
    }
  }

  function handleTimeChange(event, selected) {
    setShowTimePicker(false);
    if (selected) {
      const merged = new Date(startDate);
      merged.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
      setStartDate(merged);
    }
  }

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert('Nom manquant', 'Donne un nom à cet événement.');
      return;
    }
    const hours = recurring ? resolveHours(selectedRecurrence) : resolveHours(selectedDuration);
    if (!hours || hours <= 0) {
      Alert.alert('Durée invalide', 'Indique une durée en heures supérieure à 0.');
      return;
    }

    setSaving(true);
    try {
      if (isEditing) {
        await updateEvent({
          groupId,
          eventId,
          changes: recurring
            ? { name: name.trim(), recurrenceHours: hours, ...(dynamicTarget ? { adaptStep } : {}) }
            : { name: name.trim(), durationHours: hours },
        });
        navigation.goBack();
      } else {
        const newId = await createEvent({
          groupId,
          createdBy: uid,
          name: name.trim(),
          recurring,
          recurrenceHours: recurring ? hours : null,
          durationHours: recurring ? null : hours,
          startedAt: recurring ? startDate : null,
          dynamicTarget: recurring && dynamicTarget, // ← ajouté
          adaptStep, // ← ajouté
        });
        navigation.replace('Event', { groupId, eventId: newId });
      }
    } catch (err) {
      Alert.alert('Erreur', err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const presets = recurring ? RECURRENCE_PRESETS : DURATION_PRESETS;
  const selected = recurring ? selectedRecurrence : selectedDuration;
  const setSelected = recurring ? setSelectedRecurrence : setSelectedDuration;

  return (
    <FormScreen contentStyle={{ gap: spacing.lg }}>
      <View>
        <Text style={styles.sectionTitle}>Nom de l'événement</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex : Vacances août 2026"
          placeholderTextColor={colors.muted}
          value={name}
          onChangeText={setName}
        />
      </View>

      <View style={styles.switchRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>Récurrent</Text>
          <Text style={styles.hint}>
            {recurring
              ? 'Se répète automatiquement (ex : chaque semaine).'
              : 'Une seule session, avec un démarrage manuel.'}
          </Text>
        </View>
        <Switch
          value={recurring}
          onValueChange={setRecurring}
          disabled={isEditing}
          trackColor={switchTrackColors}
          ios_backgroundColor={colors.border}
        />
      </View>
      {isEditing && <Text style={styles.hint}>Le type (récurrent ou non) ne peut pas être changé après création.</Text>}

      <View>
        <Text style={styles.sectionTitle}>{recurring ? 'Fréquence' : 'Durée'}</Text>
        <View style={styles.row}>
          {presets.map((p) => (
            <Pressable
              key={p.label}
              accessibilityRole="button"
              accessibilityState={{ selected: selected.label === p.label }}
              onPress={() => setSelected(p)}
              style={[styles.chip, selected.label === p.label && styles.chipSelected]}
            >
              <Text style={styles.chipText}>{p.label}</Text>
            </Pressable>
          ))}
        </View>
        {selected.hours === null && (
          <TextInput
            style={[styles.input, { marginTop: spacing.sm }]}
            keyboardType="numeric"
            placeholder="Nombre d'heures"
            placeholderTextColor={colors.muted}
            value={customHours}
            onChangeText={setCustomHours}
          />
        )}
      </View>

      {/* ↓ Bloc ajouté : objectif dynamique (uniquement pour un événement récurrent) */}
      {recurring && (
        <View>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Objectif dynamique</Text>
              <Text style={styles.hint}>
                L'objectif de chaque challenge s'adapte à chaque période selon le résultat de la précédente.
              </Text>
            </View>
            <Switch
              value={dynamicTarget}
              onValueChange={setDynamicTarget}
              disabled={isEditing}
              trackColor={switchTrackColors}
              ios_backgroundColor={colors.border}
            />
          </View>
          {dynamicTarget && (
            <View>
              <Text style={styles.hint}>Ajustement à chaque période (hausse si atteint, baisse sinon) :</Text>
              <View style={styles.row}>
                {[5, 10, 20].map((s) => (
                  <Pressable
                    key={s}
                    accessibilityRole="button"
                    accessibilityState={{ selected: adaptStep === s }}
                    onPress={() => setAdaptStep(s)}
                    style={[styles.chip, adaptStep === s && styles.chipSelected]}
                  >
                    <Text style={styles.chipText}>{s} %</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>
      )}

      {recurring && !isEditing && (
        <View>
          <Text style={styles.sectionTitle}>Départ de la première période</Text>
          <Text style={styles.hint}>
            Ex : pour un hebdo qui tombe chaque dimanche à minuit, choisis le prochain dimanche à 00:00.
          </Text>
          <View style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Date de départ, ${startDate.toLocaleDateString('fr-FR')}`}
              style={[styles.input, { flex: 1 }]}
              onPress={() => setShowDatePicker(true)}
            >
              <Text style={styles.dateText}>{startDate.toLocaleDateString('fr-FR')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Heure de départ, ${startDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`}
              style={[styles.input, { flex: 1 }]}
              onPress={() => setShowTimePicker(true)}
            >
              <Text style={styles.dateText}>
                {startDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </Pressable>
          </View>
          {showDatePicker && (
            <DateTimePicker value={startDate} mode="date" display="default" onChange={handleDateChange} />
          )}
          {showTimePicker && (
            <DateTimePicker value={startDate} mode="time" display="default" is24Hour onChange={handleTimeChange} />
          )}
        </View>
      )}

      <Button
        label={isEditing ? 'Enregistrer' : "Créer l'événement"}
        onPress={handleSave}
        disabled={saving}
        loading={saving}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { color: colors.text, fontSize: 15, fontWeight: '600', marginBottom: spacing.sm },
  hint: { color: colors.muted, fontSize: 12, marginTop: 2, marginBottom: spacing.sm },
  input: {
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: spacing.md,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  dateText: { color: colors.text, fontSize: 14 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipSelected: { borderColor: colors.primary, backgroundColor: `${colors.primary}26` },
  chipText: { color: colors.text, fontSize: 14 },
});
