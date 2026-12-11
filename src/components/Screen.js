import React from 'react';
import { KeyboardAvoidingView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SurfaceGradient from './SurfaceGradient';

// Ajoute l'espace nécessaire en bas pour ne pas passer derrière la barre
// de navigation du téléphone (boutons Android, home bar iOS).
export default function Screen({ style, children, keyboardAvoidance }) {
  const insets = useSafeAreaInsets();
  const content = (
    <View style={[style, { paddingBottom: insets.bottom }]}>
      <SurfaceGradient />
      {children}
    </View>
  );
  if (!keyboardAvoidance) return content;
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior="padding"
      enabled={keyboardAvoidance.enabled}
      keyboardVerticalOffset={keyboardAvoidance.offset}
    >
      {content}
    </KeyboardAvoidingView>
  );
}
