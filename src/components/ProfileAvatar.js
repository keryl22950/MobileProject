import React, { useEffect, useState } from 'react';
import AvatarArtwork from './AvatarArtwork';
import EditAvatar from './EditAvatar';
import { subscribeToUserProfile } from '../services/users';

export default function ProfileAvatar({ uid, size = 40, editable = false }) {
  const [avatar, setAvatar] = useState(null);
  useEffect(() => {
    if (!uid) return;
    return subscribeToUserProfile(
      uid,
      (profile) => setAvatar({ uid, preset: profile?.avatarPreset }),
      () => setAvatar(null)
    );
  }, [uid]);
  const preset = avatar?.uid === uid ? avatar?.preset : null;

  return (
    <>
      <AvatarArtwork preset={preset} size={size} />
      {editable && <EditAvatar uid={uid} currentPreset={preset} />}
    </>
  );
}
