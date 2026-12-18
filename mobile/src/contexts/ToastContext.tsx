import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radii, shadows, spacing } from '../theme';
import { useTheme } from './ThemeContext';

type ToastVariant = 'success' | 'error' | 'info' | 'warning';

interface ToastState {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant, durationMs?: number) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => undefined,
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { colors, reducedMotion } = useTheme();
  const [toast, setToast] = useState<ToastState | null>(null);
  const translateY = useRef(new Animated.Value(-80)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(1)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -80,
        duration: reducedMotion ? 80 : 200,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: reducedMotion ? 80 : 180,
        useNativeDriver: true,
      }),
    ]).start(() => setToast(null));
  }, [opacity, reducedMotion, translateY]);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'info', durationMs = 3200) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      const id = Date.now();
      setToast({ id, message, variant });
      progress.setValue(1);

      if (reducedMotion) {
        translateY.setValue(0);
        opacity.setValue(1);
      } else {
        translateY.setValue(-80);
        opacity.setValue(0);
        Animated.parallel([
          Animated.spring(translateY, {
            toValue: 0,
            damping: 16,
            stiffness: 220,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 1,
            duration: 180,
            useNativeDriver: true,
          }),
        ]).start();
      }

      Animated.timing(progress, {
        toValue: 0,
        duration: durationMs,
        useNativeDriver: false,
      }).start();

      timerRef.current = setTimeout(hideToast, durationMs);
    },
    [hideToast, opacity, progress, reducedMotion, translateY]
  );

  const accent =
    toast?.variant === 'success'
      ? colors.success
      : toast?.variant === 'error'
      ? colors.danger
      : toast?.variant === 'warning'
      ? colors.warning
      : colors.info;

  const iconName: keyof typeof Ionicons.glyphMap =
    toast?.variant === 'success'
      ? 'checkmark-circle'
      : toast?.variant === 'error'
      ? 'alert-circle'
      : toast?.variant === 'warning'
      ? 'warning'
      : 'information-circle';

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.wrapper,
            {
              opacity,
              transform: [{ translateY }],
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={hideToast}
            style={[
              styles.toast,
              shadows.elevated,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderTranslucent,
                borderLeftColor: accent,
              },
            ]}
          >
            <View style={styles.row}>
              <Ionicons name={iconName} size={20} color={accent} />
              <Text style={[styles.text, { color: colors.textPrimary }]} numberOfLines={3}>
                {toast.message}
              </Text>
              <Ionicons name="close" size={16} color={colors.textMuted} />
            </View>
            <View style={[styles.track, { backgroundColor: colors.borderLight }]}>
              <Animated.View
                style={[
                  styles.bar,
                  {
                    backgroundColor: accent,
                    width: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', '100%'],
                    }),
                  },
                ]}
              />
            </View>
          </TouchableOpacity>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 54 : 24,
    left: spacing.md,
    right: spacing.md,
    zIndex: 9999,
  },
  toast: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderLeftWidth: 4,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  text: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 19,
  },
  track: {
    height: 3,
    width: '100%',
  },
  bar: {
    height: '100%',
  },
});
