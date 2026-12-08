import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import ActivityEntry from '../components/ActivityEntry';
import PresetPicker from '../components/PresetPicker';
import Screen from '../components/Screen';
import { colors, spacing } from '../theme';

export default function QuickLogScreen({ navigation }) {
  const [preset, setPreset] = useState(null);
  if (preset) return <ActivityEntry activity={preset} onDone={() => navigation.goBack()} />;
  return (
    <Screen style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}>
        {Platform.OS === 'android' && (
          <Pressable
            style={styles.import}
            accessibilityRole="button"
            onPress={() => navigation.navigate('ImportHealthConnect')}
          >
            <Ionicons name="watch-outline" size={22} color={colors.primary} />
            <Text style={styles.label}>Importer depuis ma montre</Text>
          </Pressable>
        )}
        <PresetPicker onSelect={setPreset} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  import: {
    minHeight: 48,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 12,
  },
  label: { color: colors.text, fontSize: 16, fontWeight: '700', flexShrink: 1 },
});
