import React, { useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Button from './Button';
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
              <Button
                key={label}
                label={label}
                icon={icon}
                variant={destructive ? 'danger' : 'quiet'}
                align="start"
                compact
                onPress={() => close(onPress)}
              />
            ))}
            <Button label="Fermer" variant="secondary" compact onPress={() => close()} />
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
});
