import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { radii, spacing } from '../theme';

let splashPlayedThisSession = false;

export function SplashScreenOverlay() {
  const { reducedMotion } = useTheme();
  const [visible, setVisible] = useState(!splashPlayedThisSession && !reducedMotion);

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.76)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.9)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  const dismiss = () => {
    splashPlayedThisSession = true;
    Animated.timing(containerOpacity, {
      toValue: 0,
      duration: 320,
      useNativeDriver: true,
    }).start(() => setVisible(false));
  };

  useEffect(() => {
    if (!visible) {
      splashPlayedThisSession = true;
      return;
    }

    const haloLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(haloScale, {
          toValue: 1.24,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(haloScale, {
          toValue: 0.92,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    haloLoop.start();

    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        damping: 14,
        stiffness: 180,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 420,
        useNativeDriver: true,
      }),
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 1350,
        useNativeDriver: false,
      }),
    ]).start(() => {
      dismiss();
    });

    return () => haloLoop.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible) return null;

  return (
    <Animated.View style={[styles.overlay, { opacity: containerOpacity }]}>
      <Pressable style={styles.pressable} onPress={dismiss}>
        <View style={styles.center}>
          <Animated.View
            style={[
              styles.halo,
              {
                transform: [{ scale: haloScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.logoCircle,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <Ionicons name="shield-checkmark" size={50} color="#FFFFFF" />
          </Animated.View>

          <Animated.Text
            style={[
              styles.brand,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            RescueNet
          </Animated.Text>
          <Animated.Text style={[styles.tagline, { opacity: logoOpacity }]}>
            Signalement & Coordination d’Urgence
          </Animated.Text>

          <View style={styles.progressTrack}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  width: progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%'],
                  }),
                },
              ]}
            />
          </View>
        </View>

        <Text style={styles.skipHint}>Toucher pour passer</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#09162B',
    zIndex: 10000,
  },
  pressable: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  center: {
    alignItems: 'center',
  },
  halo: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(220, 38, 38, 0.16)',
    top: -22,
  },
  logoCircle: {
    width: 104,
    height: 104,
    borderRadius: 30,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 8,
  },
  brand: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.8,
    marginTop: spacing.lg,
  },
  tagline: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 14,
    fontWeight: '500',
    marginTop: 6,
  },
  progressTrack: {
    width: 180,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    marginTop: spacing.xl,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#EF4444',
    borderRadius: radii.pill,
  },
  skipHint: {
    position: 'absolute',
    bottom: 42,
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: 12,
    fontWeight: '600',
  },
});
