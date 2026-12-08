import React, { useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme';

export default function ActionMenu({ title, actions, onClose }) {
  const { bottom } = useSafeAreaInsets();
  const [visible, setVisible] = useState(true);
  const afterClose = useRef(null);

  function finish() {
    const action = afterClose.current;
    afterClose.current = null;
    onClose();
    action?.();
  }

  function close(action) {
    if (afterClose.current) return;
    afterClose.current = action;
    setVisible(false);
    if (Platform.OS !== 'ios') requestAnimationFrame(finish);
  }

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={() => close()} onDismiss={finish}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessible={false} />
        <View style={[styles.sheet, { paddingBottom: spacing.md + bottom }]} accessibilityViewIsModal>
          <ScrollView bounces={false}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {actions.map(({ label, icon, destructive, onPress }) => (
              <Pressable key={label} accessibilityRole="button" style={styles.item} onPress={() => close(onPress)}>
                <Ionicons name={icon} size={20} color={destructive ? colors.danger : colors.primary} />
                <Text style={[styles.label, destructive && styles.danger]}>{label}</Text>
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" style={styles.item} onPress={() => close()}>
              <Text style={styles.label}>Fermer</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0009' },
  sheet: {
    backgroundColor: colors.card,
    maxHeight: '80%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.md,
  },
  title: { color: colors.text, fontSize: 20, fontWeight: '800', padding: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, minHeight: 48 },
  label: { color: colors.text, flex: 1, fontSize: 16 },
  danger: { color: colors.danger },
});
