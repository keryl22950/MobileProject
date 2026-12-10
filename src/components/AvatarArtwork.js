import React from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SvgXml } from 'react-native-svg';
import { getAvatarPreset } from '../data/avatarPresets';
import { colors } from '../theme';

export default function AvatarArtwork({ preset, size }) {
  const artwork = getAvatarPreset(preset);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}
    >
      {artwork ? (
        <SvgXml xml={artwork.svg} width={size} height={size} />
      ) : (
        <Ionicons name="person-outline" size={size * 0.48} color={colors.primary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
