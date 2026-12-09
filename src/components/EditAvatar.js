import React, { useState } from 'react';
import { Alert } from 'react-native';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import Button from './Button';
import { setProfileAvatar } from '../services/avatars';

export default function EditAvatar({ uid }) {
  const [busy, setBusy] = useState(false);

  async function changePhoto() {
    setBusy(true);
    try {
      const selection = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1] });
      if (selection.canceled) return;
      const asset = selection.assets[0];
      const editor = ImageManipulator.manipulate(asset.uri);
      const edge = Math.max(asset.width, asset.height);
      if (edge > 512) {
        editor.resize(asset.width >= asset.height ? { width: 512 } : { height: 512 });
      }
      const image = await editor.renderAsync();
      const photo = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
      if (!photo.uri) throw new Error('La photo est illisible.');
      try {
        await setProfileAvatar(uid, photo.uri);
      } finally {
        if (photo.uri.startsWith('blob:')) URL.revokeObjectURL(photo.uri);
      }
    } catch (error) {
      const storageUnavailable = error.code === 'storage/bucket-not-found'
        || (error.code === 'storage/unknown' && error.status === 404);
      Alert.alert(
        'Photo indisponible',
        storageUnavailable ? 'Le stockage des photos est temporairement indisponible.' : error.message
      );
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto() {
    setBusy(true);
    try {
      await setProfileAvatar(uid, null);
    } catch (error) {
      Alert.alert('Retrait impossible', error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      label="Photo de profil"
      variant="quiet"
      icon="image-outline"
      compact
      loading={busy}
      onPress={() =>
        Alert.alert('Photo de profil', undefined, [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Choisir une photo', onPress: changePhoto },
          { text: 'Retirer la photo', style: 'destructive', onPress: removePhoto },
        ])
      }
    />
  );
}
