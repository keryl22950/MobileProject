import React, { useState } from 'react';
import { Text, StyleSheet, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '../components/Button';
import { colors, spacing } from '../theme';
import { useAuth } from '../context/AuthContext';
import AccountScreen from './AccountScreen';
import FormScreen from '../components/FormScreen';

export default function NamePromptScreen() {
  const { setDisplayName } = useAuth();
  const [name, setName] = useState('');
  const [recovering, setRecovering] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleConfirm() {
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await setDisplayName(name.trim());
    } catch {
      Alert.alert('Profil indisponible', 'Impossible d’enregistrer ton prénom. Vérifie ta connexion.');
    } finally {
      setSaving(false);
    }
  }

  if (recovering) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
        <AccountScreen recover onCancel={() => setRecovering(false)} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <FormScreen contentStyle={styles.container}>
        <Text style={styles.brand}>CoPeak</Text>
        <Text style={styles.tagline} accessibilityLanguage="en">
          together we rise
        </Text>
        <Text style={styles.title}>Comment tu t'appelles ?</Text>
        <Text style={styles.subtitle}>C'est ce nom qui sera affiché aux autres membres de tes groupes.</Text>
        <TextInput
          style={styles.input}
          placeholder="Ton prénom"
          placeholderTextColor={colors.muted}
          value={name}
          onChangeText={setName}
          autoFocus
        />
        <Button label="C'est parti" onPress={handleConfirm} disabled={saving} loading={saving} />
        <Button label="J’ai déjà un compte" onPress={() => setRecovering(true)} disabled={saving} variant="quiet" />
      </FormScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    justifyContent: 'center',
    gap: spacing.sm,
  },
  brand: { color: colors.text, fontSize: 38, fontWeight: '800', textAlign: 'center' },
  tagline: { color: colors.primary, fontSize: 15, fontWeight: '600', textAlign: 'center', marginBottom: spacing.lg },
  title: { color: colors.text, fontSize: 22, fontWeight: '700', textAlign: 'center' },
  subtitle: { color: colors.muted, fontSize: 13, textAlign: 'center', marginBottom: spacing.md },
  input: {
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: spacing.md,
    color: colors.text,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
