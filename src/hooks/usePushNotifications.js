import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { StackActions } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { notificationDestination } from '../navigation/notificationDestination';
import { syncPushDevice } from '../services/pushDevices';
import { markNotificationRead } from '../services/notificationInbox';

const mobile = Platform.OS === 'android' || Platform.OS === 'ios';

if (mobile) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export function usePushNotifications(uid, navigation) {
  const handled = useRef(null);
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!uid || !mobile) return;
    const refresh = (token) => void syncPushDevice(uid, token).catch(() => {});
    refresh();
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    const device = Notifications.addPushTokenListener(refresh);
    return () => {
      app.remove();
      device.remove();
    };
  }, [uid]);

  useEffect(() => {
    if (!uid || !response || !navigation.isReady()) return;
    const request = response.notification.request;
    if (handled.current === request.identifier) return;
    handled.current = request.identifier;
    void Notifications.clearLastNotificationResponseAsync().catch(() => {});
    const { data } = request.content;
    if (data.recipientUid !== uid) return;
    const destination = notificationDestination(data);
    if (!destination) return;
    if (typeof data.alertId === 'string' && /^[a-f0-9]{64}$/.test(data.alertId)) {
      void markNotificationRead(uid, data.alertId).catch(() => {});
    }
    navigation.dispatch(StackActions.push(destination.name, destination.params));
  }, [uid, response, navigation]);
}
