import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMotionPreference } from '../context/MotionContext';
import { colors, spacing, typography } from '../theme';
import SurfaceGradient from './SurfaceGradient';

export default function BottomSheet({ title, content: Content, contentProps, onClose }) {
  const { bottom } = useSafeAreaInsets();
  const reduced = useMotionPreference();
  const [visible, setVisible] = useState(true);
  const [progress] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const animation = useRef(null);
  const dismissal = useRef(null);
  const frame = useRef(null);

  useEffect(
    () => () => {
      animation.current?.stop();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    []
  );
  useEffect(() => {
    if (reduced && !dismissal.current) {
      animation.current?.stop();
      progress.setValue(1);
    }
  }, [progress, reduced]);

  function animate(toValue, duration, onFinish) {
    animation.current?.stop();
    animation.current = Animated.timing(progress, {
      toValue,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.current.start(({ finished }) => {
      if (finished) onFinish?.();
    });
  }

  function finish() {
    const operation = dismissal.current;
    if (!operation || operation.finished) return;
    operation.finished = true;
    onClose();
    operation.action?.();
  }

  function hide() {
    setVisible(false);
    if (Platform.OS !== 'ios') frame.current = requestAnimationFrame(finish);
  }

  function dismiss(action) {
    if (dismissal.current) return;
    dismissal.current = { action };
    if (reduced) hide();
    else animate(0, 150, hide);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onShow={() => {
        if (dismissal.current) return;
        if (reduced) progress.setValue(1);
        else animate(1, 220);
      }}
      onRequestClose={() => dismiss()}
      onDismiss={finish}
    >
      <View style={styles.overlay}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.scrim, { opacity: progress }]} />
        <Pressable style={StyleSheet.absoluteFill} onPress={() => dismiss()} accessible={false} />
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.panel,
            {
              opacity: progress,
              transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
            },
          ]}
        >
          <SurfaceGradient tone="panel" />
          <ScrollView
            bounces={false}
            style={styles.scroll}
            contentContainerStyle={[styles.content, { paddingBottom: spacing.md + bottom }]}
          >
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            <Content {...contentProps} dismiss={dismiss} />
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: '#0009' },
  panel: {
    backgroundColor: colors.card,
    maxHeight: '80%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  scroll: { flexGrow: 0 },
  content: { padding: spacing.md, gap: spacing.sm },
  title: { ...typography.section, color: colors.text, padding: spacing.sm },
});
