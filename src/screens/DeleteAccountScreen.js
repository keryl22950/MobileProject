import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput } from 'react-native';
import Button from '../components/Button';
import FormScreen from '../components/FormScreen';
import { auth } from '../services/firebase';
import { requestAccountDeletion } from '../services/accountDeletion';
import { colors, spacing, typography } from '../theme';

export default function DeleteAccountScreen() {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const linked = auth.currentUser && !auth.currentUser.isAnonymous;

  async function submit() {
    setBusy(true);
    try {
      await requestAccountDeletion(password);
    } catch (error) {
      const message =
        error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password'
          ? 'Vérifie ton mot de passe.'
          : 'La demande n’a pas pu être confirmée. Réessaie lorsque le service est disponible.';
      Alert.alert('Suppression indisponible', message);
    } finally {
      setBusy(false);
    }
  }

  function confirm() {
    Alert.alert('Supprimer définitivement ton compte ?', 'Cette action ne peut pas être annulée.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: submit },
    ]);
  }

  return (
    <FormScreen>
      <Text style={styles.title} accessibilityRole="header">
        Supprimer mon compte
      </Text>
      <Text style={styles.detail}>
        Ton profil, ta photo et ton historique personnel seront supprimés. Les contributions et messages partagés
        resteront sous le nom « Compte supprimé ». Un membre reprendra les groupes que tu possèdes, ou le groupe sera
        supprimé s’il est vide.
      </Text>
      {linked && (
        <TextInput
          value={password}
          onChangeText={setPassword}
          style={styles.input}
          placeholder="Mot de passe"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Mot de passe"
          secureTextEntry
          autoComplete="current-password"
          editable={!busy}
        />
      )}
      <Button
        label="Demander la suppression"
        onPress={confirm}
        loading={busy}
        disabled={linked && !password}
        variant="danger"
        icon="trash-outline"
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.section, color: colors.text },
  detail: { ...typography.detail, color: colors.muted },
  input: { padding: spacing.md, backgroundColor: colors.card, color: colors.text, borderRadius: 12 },
});
