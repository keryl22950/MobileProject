import React from 'react';
import { Text, View } from 'react-native';
import Button from './Button';
import { colors, spacing } from '../theme';

export default function FeedMore({ hasMore, loading, error, loadOlder, label = 'Afficher les activités précédentes' }) {
  if (!hasMore && !error) return null;
  return (
    <View style={{ gap: spacing.sm, paddingVertical: spacing.sm }}>
      {!!error && <Text style={{ color: colors.muted, textAlign: 'center' }}>{error}</Text>}
      {hasMore && <Button label={label} loading={loading} variant="quiet" compact onPress={loadOlder} />}
    </View>
  );
}
