import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, deadlineWarningMs } from '../theme';

function splitDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds };
}

function pad(n) {
  return String(n).padStart(2, '0');
}

export default function Countdown({
  target,
  label,
  warnOnDeadline = false,
  compact = false,
  hero = false,
  summary = false,
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), summary ? 30000 : 1000);
    return () => clearInterval(interval);
  }, [summary]);

  if (!target) return null;
  const diff = target.getTime() - now;
  const ended = diff <= 0;
  const warningStyle = warnOnDeadline && diff <= deadlineWarningMs && styles.warning;
  const { days, hours, minutes, seconds } = splitDuration(diff);

  if (summary) {
    const time = days
      ? `${days} j ${hours} h`
      : hours
        ? `${hours} h ${minutes} min`
        : `${Math.max(1, Math.ceil(diff / 60000))} min`;
    return <Text style={[styles.summary, !ended && warningStyle]}>{ended ? 'Terminé' : `Reste ${time}`}</Text>;
  }

  if (compact) {
    const time = `${days ? `${days} j ` : ''}${pad(hours)} h ${pad(minutes)} min ${pad(seconds)} s`;
    const clock = `${days ? `${days} j  ` : ''}${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    return (
      <View style={[styles.compactContainer, hero && styles.heroContainer]}>
        {label && <Text style={styles.compactLabel}>{label}</Text>}
        <Text
          style={[styles.compactValue, hero && styles.heroValue, ended ? styles.compactEnded : warningStyle]}
          accessibilityLabel={hero && !ended ? time : undefined}
          numberOfLines={hero ? 1 : undefined}
          adjustsFontSizeToFit={hero}
        >
          {ended ? 'Terminé' : hero ? clock : time}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      {ended ? (
        <Text style={styles.ended}>Terminé</Text>
      ) : (
        <View style={styles.row}>
          {days > 0 && (
            <View style={styles.block}>
              <Text style={[styles.value, warningStyle]}>{days}</Text>
              <Text style={styles.unit}>j</Text>
            </View>
          )}
          <View style={styles.block}>
            <Text style={[styles.value, warningStyle]}>{pad(hours)}</Text>
            <Text style={styles.unit}>h</Text>
          </View>
          <Text style={[styles.sep, warningStyle]}>:</Text>
          <View style={styles.block}>
            <Text style={[styles.value, warningStyle]}>{pad(minutes)}</Text>
            <Text style={styles.unit}>m</Text>
          </View>
          <Text style={[styles.sep, warningStyle]}>:</Text>
          <View style={styles.block}>
            <Text style={[styles.value, warningStyle]}>{pad(seconds)}</Text>
            <Text style={styles.unit}>s</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { color: colors.muted, fontSize: 14, fontVariant: ['tabular-nums'] },
  container: { alignItems: 'center', marginVertical: 12 },
  label: { color: colors.muted, fontSize: 12, textTransform: 'uppercase', marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  block: { alignItems: 'center', minWidth: 40 },
  value: { color: colors.text, fontSize: 34, fontWeight: '800' },
  unit: { color: colors.muted, fontSize: 11, marginTop: -4 },
  sep: { color: colors.text, fontSize: 30, fontWeight: '800', marginBottom: 6 },
  ended: { color: colors.muted, fontSize: 22, fontWeight: '700' },
  compactContainer: { alignItems: 'flex-end' },
  compactLabel: { color: colors.muted, fontSize: 12, textAlign: 'right' },
  compactValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
    marginTop: 4,
  },
  compactEnded: { color: colors.muted },
  heroContainer: { alignItems: 'flex-start' },
  heroValue: { fontSize: 28, textAlign: 'left', fontWeight: '800' },
  warning: { color: colors.warning },
});
