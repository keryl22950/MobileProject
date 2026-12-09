import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { readAvatar } from '../services/avatars';
import { subscribeToUserProfile } from '../services/users';
import { colors } from '../theme';

export default function ProfileAvatar({ uid, size = 40 }) {
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    if (!uid) return;
    let revision = 0;
    const unsubscribe = subscribeToUserProfile(
      uid,
      (profile) => {
        const current = ++revision;
        readAvatar(uid, profile?.avatarKey).then((uri) => {
          if (current === revision) setPhoto({ uid, uri });
        });
      },
      () => {
        revision++;
        setPhoto({ uid, uri: null });
      }
    );
    return () => {
      revision++;
      unsubscribe();
    };
  }, [uid]);
  const uri = photo?.uid === uid ? photo?.uri : null;

  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]} accessible={false}>
      {uri ? (
        <Image source={{ uri }} style={styles.photo} accessible={false} />
      ) : (
        <Ionicons name="person-outline" size={size * 0.48} color={colors.primary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
});
