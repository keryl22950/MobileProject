import React, { useRef, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput } from 'react-native';
import { auth } from '../services/firebase';
import { unregisterPushDevice } from '../services/pushDevices';
import {
  accountErrorMessage,
  linkAnonymousAccount,
  recoverAccount,
  requestPasswordReset,
  sendAccountVerification,
  signOutOfAccount,
} from '../services/accounts';
import Button from '../components/Button';
import FormScreen from '../components/FormScreen';
import { colors, spacing } from '../theme';

export default function AccountScreen({ recover = false, onCancel }) {
  const [accountEmail, setAccountEmail] = useState(auth.currentUser?.email);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function run(action) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      Alert.alert('Compte', accountErrorMessage(error));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <FormScreen contentStyle={styles.content}>
      {accountEmail ? (
        <>
          <Text style={styles.text}>Compte associé à {accountEmail}.</Text>
          <Button
            label="Envoyer un e-mail de vérification"
            onPress={() =>
              run(async () => {
                await sendAccountVerification();
                Alert.alert('E-mail envoyé', 'Ouvre le lien reçu pour confirmer ton adresse.');
              })
            }
            disabled={busy}
            loading={busy}
          />
          <Button
            label="Se déconnecter"
            onPress={() =>
              Alert.alert('Se déconnecter ?', 'Tu pourras te reconnecter avec ton adresse e-mail.', [
                { text: 'Annuler', style: 'cancel' },
                {
                  text: 'Se déconnecter',
                  onPress: () =>
                    run(async () => {
                      await unregisterPushDevice(auth.currentUser?.uid).catch(() => {});
                      await signOutOfAccount();
                    }),
                },
              ])
            }
            disabled={busy}
            variant="danger"
            icon="log-out-outline"
          />
        </>
      ) : (
        <>
          <Text style={styles.text}>
            {recover
              ? 'Connecte-toi pour retrouver tes groupes et tes activités.'
              : 'Associe une adresse e-mail pour retrouver ce compte et ses activités sur un autre téléphone.'}
          </Text>
          <TextInput
            accessibilityLabel="Adresse e-mail"
            style={styles.input}
            placeholder="Adresse e-mail"
            placeholderTextColor={colors.muted}
            value={email}
            onChangeText={setEmail}
            editable={!busy}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
          />
          <TextInput
            accessibilityLabel="Mot de passe"
            style={styles.input}
            placeholder={recover ? 'Mot de passe' : 'Mot de passe (8 caractères minimum)'}
            placeholderTextColor={colors.muted}
            value={password}
            onChangeText={setPassword}
            editable={!busy}
            secureTextEntry
            autoComplete={recover ? 'current-password' : 'new-password'}
          />
          <Button
            label={recover ? 'Se connecter' : 'Associer cette adresse'}
            onPress={() =>
              run(async () => {
                if (recover) {
                  await recoverAccount(email, password);
                } else {
                  const linked = await linkAnonymousAccount(email, password);
                  setAccountEmail(linked.email);
                  Alert.alert('Compte associé', 'Tes groupes et ton historique sont conservés.');
                }
                setPassword('');
              })
            }
            disabled={busy}
            loading={busy}
          />
          {recover && (
            <>
              <Button
                label="Mot de passe oublié"
                onPress={() =>
                  run(async () => {
                    await requestPasswordReset(email);
                    Alert.alert(
                      'Réinitialisation',
                      'Si cette adresse est associée à un compte, tu recevras un lien de réinitialisation.'
                    );
                  })
                }
                disabled={busy}
                variant="quiet"
              />
              <Button label="Retour" onPress={onCancel} disabled={busy} variant="quiet" />
            </>
          )}
        </>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md },
  text: { color: colors.text, lineHeight: 21 },
  input: {
    backgroundColor: colors.card,
    color: colors.text,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    padding: spacing.md,
  },
});
