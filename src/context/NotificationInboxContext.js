import React, { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { subscribeToFriendRequests } from '../services/friendRequests';
import { subscribeToGroupInvitations } from '../services/groupInvitations';
import { subscribeToNewAlerts } from '../services/notificationInbox';
import { inboxBadge, notificationBadgeKey, parseInboxSeen, updateInbox } from '../utils/notificationBadge';

const NotificationInbox = createContext(null);

export function NotificationInboxProvider({ uid, children }) {
  const key = notificationBadgeKey(uid);
  const [inbox, dispatch] = useReducer(updateInbox, {
    alerts: [],
    requests: [],
    invitations: [],
    open: false,
    active: AppState.currentState === 'active',
    seen: null,
    startingSeen: null,
  });
  const [requestsFailed, setRequestsFailed] = useState(false);
  const saving = useRef(Promise.resolve());
  const { open, seen, startingSeen, requests, invitations } = inbox;
  const unreadCount = !open && seen ? inboxBadge(inbox, seen).count : 0;
  const setInboxOpen = useCallback((open) => dispatch({ open }), []);

  useEffect(() => {
    let current = true;
    AsyncStorage.getItem(key)
      .catch(() => null)
      .then((value) => {
        if (!current) return;
        const saved = parseInboxSeen(value);
        dispatch({ seen: saved, startingSeen: saved });
      });
    return () => {
      current = false;
    };
  }, [key]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => dispatch({ active: state === 'active' }));
    return () => listener.remove();
  }, []);

  useEffect(() => {
    const stopRequests = subscribeToFriendRequests(
      uid,
      (requests) => dispatch({ requests }),
      () => setRequestsFailed(true)
    );
    const stopInvitations = subscribeToGroupInvitations(uid, (invitations) => dispatch({ invitations }));
    return () => {
      stopRequests();
      stopInvitations();
    };
  }, [uid]);
  useEffect(() => {
    if (startingSeen) {
      return subscribeToNewAlerts(
        uid,
        startingSeen.alerts,
        (alerts) => dispatch({ alerts }),
        () => {}
      );
    }
  }, [uid, startingSeen]);

  useEffect(() => {
    if (seen === startingSeen) return;
    saving.current = saving.current.then(() => AsyncStorage.setItem(key, JSON.stringify(seen))).catch(() => {});
  }, [key, seen, startingSeen]);

  return (
    <NotificationInbox.Provider value={{ unreadCount, setInboxOpen, requests, requestsFailed, invitations }}>
      {children}
    </NotificationInbox.Provider>
  );
}

export function useNotificationInbox() {
  return useContext(NotificationInbox);
}
