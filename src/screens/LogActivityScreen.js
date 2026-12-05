import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import ActivityEntry from '../components/ActivityEntry';
import Screen from '../components/Screen';
import { getPreset } from '../data/presets';
import { subscribeToChallenge } from '../services/challenges';
import { colors, spacing } from '../theme';

export default function LogActivityScreen({ route, navigation }) {
  const { groupId, eventId, challengeId, periodKey } = route.params;
  const [challenge, setChallenge] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(
    () => subscribeToChallenge(groupId, eventId, challengeId, setChallenge, () => setFailed(true)),
    [groupId, eventId, challengeId]
  );

  if (!challenge)
    return (
      <Screen style={{ flex: 1, padding: spacing.md }}>
        <Text style={{ color: colors.text }}>
          {failed ? 'Impossible de charger le challenge.' : 'Chargement du challenge…'}
        </Text>
      </Screen>
    );
  const activity = {
    id: challenge.presetId,
    label: challenge.label,
    unit: challenge.unit,
    icon: challenge.icon,
    usesGPS: challenge.unit === 'km' && getPreset(challenge.presetId)?.usesGPS,
  };
  return (
    <ActivityEntry
      activity={activity}
      target={challenge.presetId === 'custom' ? { groupId, eventId, challengeId, periodKey } : undefined}
      onDone={() => navigation.goBack()}
    />
  );
}
