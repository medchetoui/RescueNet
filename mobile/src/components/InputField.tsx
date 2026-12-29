import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { radii, spacing } from '../theme';

interface Props extends TextInputProps {
  label: string;
  error?: string;
  helperText?: string;
  success?: boolean;
  rightSlot?: React.ReactNode;
  containerStyle?: ViewStyle;
}

/**
 * Champ de saisie avec label flottant animé.
 * Le label ne chevauche JAMAIS le texte saisi (pt: 22, pb: 8 quand actif/rempli).
 */
export function InputField({
  label,
  error,
  helperText,
  success = false,
  rightSlot,
  containerStyle,
  style,
  value,
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const { colors, reducedMotion } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const hasValue = typeof value === 'string' && value.length > 0;
  const shouldFloat = isFocused || hasValue;

  const floatAnim = useRef(new Animated.Value(shouldFloat ? 1 : 0)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const errOpacity = useRef(new Animated.Value(error ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(floatAnim, {
      toValue: shouldFloat ? 1 : 0,
      duration: reducedMotion ? 0 : 180,
      useNativeDriver: true,
    }).start();
  }, [floatAnim, reducedMotion, shouldFloat]);

  useEffect(() => {
    if (error) {
      Animated.timing(errOpacity, {
        toValue: 1,
        duration: reducedMotion ? 0 : 180,
        useNativeDriver: true,
      }).start();
      if (!reducedMotion) {
        shakeAnim.setValue(0);
        Animated.sequence([
          Animated.timing(shakeAnim, { toValue: -6, duration: 45, useNativeDriver: true }),
          Animated.timing(shakeAnim, { toValue: 6, duration: 45, useNativeDriver: true }),
          Animated.timing(shakeAnim, { toValue: -4, duration: 40, useNativeDriver: true }),
          Animated.timing(shakeAnim, { toValue: 0, duration: 40, useNativeDriver: true }),
        ]).start();
      }
    } else {
      Animated.timing(errOpacity, {
        toValue: 0,
        duration: reducedMotion ? 0 : 140,
        useNativeDriver: true,
      }).start();
    }
  }, [errOpacity, error, reducedMotion, shakeAnim]);

  const borderColor = error
    ? colors.danger
    : success
    ? colors.success
    : isFocused
    ? colors.navy
    : colors.border;

  const labelColor = error
    ? colors.danger
    : isFocused
    ? colors.textPrimary
    : colors.textSecondary;

  const labelTranslateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [rest.multiline ? 14 : 16, 6],
  });

  const labelScale = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.8],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        containerStyle,
        { transform: [{ translateX: shakeAnim }] },
      ]}
    >
      <View
        style={[
          styles.fieldWrapper,
          rest.multiline && styles.multilineWrapper,
          {
            backgroundColor: colors.surface,
            borderColor,
            borderWidth: isFocused || error ? 1.5 : 1,
          },
        ]}
      >
        <Animated.Text
          pointerEvents="none"
          numberOfLines={1}
          style={[
            styles.floatingLabel,
            { right: rightSlot || success ? 48 : 14 },
            {
              color: labelColor,
              transform: [
                { translateY: labelTranslateY },
                { scale: labelScale },
              ],
            },
          ]}
        >
          {label}
        </Animated.Text>

        <TextInput
          value={value}
          accessibilityLabel={label}
          placeholderTextColor={colors.textSecondary}
          selectionColor={colors.navy}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            rest.multiline && styles.multilineInput,
            rightSlot ? styles.inputWithRightSlot : null,
            !rightSlot && success ? styles.inputWithRightSlot : null,
            { color: colors.textPrimary },
            style,
          ]}
          {...rest}
          // Ne jamais afficher un placeholder qui entre en collision avec le label flottant quand vide
          placeholder={shouldFloat ? rest.placeholder : ''}
        />

        {rightSlot ? (
          <View style={styles.rightSlot}>{rightSlot}</View>
        ) : success && !error ? (
          <View style={styles.rightSlot} pointerEvents="none">
            <Ionicons name="checkmark-circle" size={20} color={colors.success} />
          </View>
        ) : null}
      </View>

      {error ? (
        <Animated.View style={[styles.errorRow, { opacity: errOpacity }]}>
          <Ionicons name="alert-circle" size={14} color={colors.danger} />
          <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
        </Animated.View>
      ) : helperText ? (
        <Text style={[styles.helperText, { color: colors.textMuted }]}>{helperText}</Text>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  fieldWrapper: {
    position: 'relative',
    minHeight: 56,
    borderRadius: radii.sm,
    justifyContent: 'center',
  },
  multilineWrapper: {
    minHeight: 112,
    justifyContent: 'flex-start',
  },
  floatingLabel: {
    position: 'absolute',
    left: 14,
    top: 0,
    fontSize: 15,
    fontWeight: '600',
    transformOrigin: 'left top',
    zIndex: 2,
  },
  input: {
    paddingTop: 22,
    paddingBottom: 8,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: '500',
    minHeight: 56,
    zIndex: 1,
  },
  inputWithRightSlot: {
    paddingRight: 48,
  },
  multilineInput: {
    minHeight: 112,
    paddingTop: 26,
    textAlignVertical: 'top',
  },
  rightSlot: {
    position: 'absolute',
    right: 10,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 5,
    paddingHorizontal: 2,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  helperText: {
    fontSize: 12,
    marginTop: 4,
    paddingHorizontal: 2,
  },
});
