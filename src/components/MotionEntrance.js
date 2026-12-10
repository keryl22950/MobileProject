import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import { useMotionPreference } from '../context/MotionContext';

export default function MotionEntrance({ active = true, distance = 6, duration = 220, children }) {
  const reduced = useMotionPreference();
  const [progress] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduced || !active) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const transition = Animated.timing(progress, {
      toValue: 1,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    transition.start();
    return () => transition.stop();
  }, [active, duration, progress, reduced]);

  return (
    <Animated.View
      style={[
        styles.content,
        {
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }),
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ content: { flex: 1 } });
