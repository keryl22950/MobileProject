import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Alert, ActivityIndicator } from 'react-native';
import PrimaryButton from '../components/PrimaryButton';
import { colors, spacing } from '../theme';
import { useAuth } from '../context/AuthContext';
import { joinGroupByCode } from '../services/groups';

export default function JoinGroupScreen({ navigation, route }) {
  const { uid, displayName } = useAuth();
  const [draft, setDraft] = useState(null);
  const [joining, setJoining] = useState(false);
  const lock = useRef(false);
  const inviteCode = route.params?.code ?? '';
  const code = draft?.inviteCode === inviteCode ? draft.value : inviteCode;

  async function handleJoin() {
    if (!code.trim() || lock.current) return;
    lock.current = true;
    setJoining(true);
    try {
      const groupId = await joinGroupByCode({ uid, userName: displayName, code });
      navigation.replace('Group', { groupId });
    } catch (err) {
      Alert.alert('Impossible de rejoindre', err.message);
    } finally {
      lock.current = false;
      setJoining(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Code d'invitation</Text>
      <TextInput
        style={styles.input}
        placeholder="Ex : AB2CD3EF4G"
        placeholderTextColor={colors.muted}
        autoCapitalize="characters"
        value={code}
        editable={!joining}
        onChangeText={(value) => setDraft({ inviteCode, value })}
      />
      <Text style={styles.hint}>Demande le code (ou le lien) à la personne qui a créé le groupe.</Text>

      <PrimaryButton style={styles.button} onPress={handleJoin} disabled={joining || !code.trim()}>
        {joining ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.buttonText}>Rejoindre</Text>}
      </PrimaryButton>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md, gap: spacing.md },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  input: {
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: spacing.md,
    color: colors.text,
    fontSize: 18,
    letterSpacing: 2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hint: { color: colors.muted, fontSize: 13 },
  button: { borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: spacing.md },
  buttonText: { color: colors.onPrimary, fontWeight: '700', fontSize: 15 },
});
