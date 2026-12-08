import React, { useRef, useState } from 'react';
import { Text, StyleSheet, TextInput, Alert } from 'react-native';
import Button from '../components/Button';
import FormScreen from '../components/FormScreen';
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
    <FormScreen>
      <Text style={styles.label}>Code d'invitation</Text>
      <TextInput
        accessibilityLabel="Code d’invitation"
        style={styles.input}
        placeholder="Ex : AB2CD3EF4G"
        placeholderTextColor={colors.muted}
        autoCapitalize="characters"
        value={code}
        editable={!joining}
        onChangeText={(value) => setDraft({ inviteCode, value })}
      />
      <Text style={styles.hint}>Demande le code (ou le lien) à la personne qui a créé le groupe.</Text>

      <Button
        label="Rejoindre"
        onPress={handleJoin}
        disabled={joining || !code.trim()}
        loading={joining}
        style={{ marginTop: spacing.md }}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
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
});
