import React, { useState } from 'react';
import { View, ActivityIndicator, Pressable, Text } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { NotificationInboxProvider } from './src/context/NotificationInboxContext';
import { MotionContext } from './src/context/MotionContext';
import AppNavigator from './src/navigation/AppNavigator';
import MotionEntrance from './src/components/MotionEntrance';
import SurfaceGradient from './src/components/SurfaceGradient';
import { linking } from './src/navigation/routes';
import NamePromptScreen from './src/screens/NamePromptScreen';
import { colors, spacing } from './src/theme';
import { usePushNotifications } from './src/hooks/usePushNotifications';
import { useReducedMotion } from './src/hooks/useReducedMotion';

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
        <SurfaceGradient />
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
        <SurfaceGradient />
        <Text style={{ color: colors.text }}>Profil indisponible. Vérifie ta connexion.</Text>
        <Pressable accessibilityRole="button" onPress={retryProfile}>
          <Text style={{ color: colors.primary }}>Réessayer</Text>
        </Pressable>
      </View>
    );
  }
  if (!displayName) {
    return (
      <MotionEntrance duration={280} distance={8}>
        <NamePromptScreen />
      </MotionEntrance>
    );
  }
  return (
    <NotificationInboxProvider key={uid} uid={uid}>
      <MotionEntrance duration={280} distance={8}>
        <AppNavigator />
      </MotionEntrance>
    </NotificationInboxProvider>
  );
}

export default function App() {
  const [navigationReady, setNavigationReady] = useState(false);
  const reducedMotion = useReducedMotion();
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
          <MotionContext.Provider value={reducedMotion}>
            <Gate navigationReady={navigationReady} />
          </MotionContext.Provider>
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
