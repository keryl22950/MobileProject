import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import ActivityEntry from '../components/ActivityEntry';
import PresetPicker from '../components/PresetPicker';
import Screen from '../components/Screen';
import { spacing } from '../theme';

export default function QuickLogScreen({ navigation }) {
  const [preset, setPreset] = useState(null);
  if (preset) return <ActivityEntry activity={preset} onDone={() => navigation.goBack()} />;
  return (
    <Screen style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}>
        <PresetPicker onSelect={setPreset} />
      </ScrollView>
    </Screen>
  );
}
