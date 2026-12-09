import React, { useState } from 'react';
import { View, ActivityIndicator, Pressable, Text } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { NotificationInboxProvider } from './src/context/NotificationInboxContext';
import AppNavigator from './src/navigation/AppNavigator';
import { linking } from './src/navigation/routes';
import NamePromptScreen from './src/screens/NamePromptScreen';
import { colors, spacing } from './src/theme';
import { usePushNotifications } from './src/hooks/usePushNotifications';

const navigation = createNavigationContainerRef();

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.card,
    text: colors.text,
    border: colors.border,
    notification: colors.danger,
  },
};

function Gate({ navigationReady }) {
  const { ready, displayName, uid, profileError, retryProfile } = useAuth();
  usePushNotifications(navigationReady && ready && displayName ? uid : null, navigation);
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }
  if (profileError) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.md,
        }}
      >
        <Text style={{ color: colors.text }}>Profil indisponible. Vérifie ta connexion.</Text>
        <Pressable accessibilityRole="button" onPress={retryProfile}>
          <Text style={{ color: colors.primary }}>Réessayer</Text>
        </Pressable>
      </View>
    );
  }
  if (!displayName) return <NamePromptScreen />;
  return (
    <NotificationInboxProvider key={uid} uid={uid}>
      <AppNavigator />
    </NotificationInboxProvider>
  );
}

export default function App() {
  const [navigationReady, setNavigationReady] = useState(false);
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer
          ref={navigation}
          onReady={() => setNavigationReady(true)}
          linking={linking}
          theme={navigationTheme}
        >
          <StatusBar style="light" />
          <Gate navigationReady={navigationReady} />
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
