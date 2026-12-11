import { useCallback } from 'react';
import { Alert, AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { offerPushPermissionOnce, requestPushPermission } from '../services/pushDevices';

export function useNotificationPermissionOffer(uid) {
  useFocusEffect(
    useCallback(() => {
      let focused = true;
      const active = () => focused && AppState.currentState === 'active';
      const offer = () =>
        void offerPushPermissionOnce(uid, active, () => {
          Alert.alert(
            'Activer les notifications ?',
            'Reçois les invitations, les mentions du chat et les rappels de tes défis. Tu peux modifier ce choix dans les paramètres.',
            [
              { text: 'Plus tard', style: 'cancel' },
              {
                text: 'Activer',
                onPress: () => {
                  if (!active()) return;
                  void requestPushPermission(uid).catch(() => {
                    Alert.alert('Notifications indisponibles', 'Tu peux réessayer depuis les paramètres de CoPeak.');
                  });
                },
              },
            ],
            { cancelable: true }
          );
        }).catch(() => {});

      offer();
      const listener = AppState.addEventListener('change', (state) => {
        if (state === 'active') offer();
      });
      return () => {
        focused = false;
        listener.remove();
      };
    }, [uid])
  );
}
