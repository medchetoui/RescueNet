import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInputProps, TouchableOpacity, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { radii, spacing } from '../theme';
import { InputField } from './InputField';

interface Props extends Omit<TextInputProps, 'secureTextEntry'> {
  label: string;
  error?: string;
  helperText?: string;
  showStrengthMeter?: boolean;
  containerStyle?: ViewStyle;
}

function computeStrength(password: string): {
  score: number;
  label: string;
  tone: 'danger' | 'warning' | 'success';
} {
  if (!password) return { score: 0, label: '', tone: 'danger' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Faible', tone: 'danger' };
  if (score === 2) return { score: 2, label: 'Moyen', tone: 'warning' };
  if (score === 3) return { score: 3, label: 'Bon', tone: 'success' };
  return { score: 4, label: 'Excellent', tone: 'success' };
}

export function PasswordInput({
  label,
  value = '',
  error,
  helperText,
  showStrengthMeter = false,
  containerStyle,
  ...rest
}: Props) {
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);

  const strength = useMemo(
    () => (showStrengthMeter ? computeStrength(String(value)) : null),
    [showStrengthMeter, value]
  );

  const strengthColor =
    strength?.tone === 'success'
      ? colors.success
      : strength?.tone === 'warning'
      ? colors.warning
      : colors.danger;

  return (
    <View style={containerStyle}>
      <InputField
        label={label}
        value={value}
        error={error}
        helperText={helperText}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        rightSlot={
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={
              visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
            }
            onPress={() => setVisible((v) => !v)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.eyeBtn}
          >
            <Ionicons
              name={visible ? 'eye-off-outline' : 'eye-outline'}
              size={22}
              color={visible ? colors.navy : colors.textMuted}
            />
          </TouchableOpacity>
        }
        {...rest}
      />

      {showStrengthMeter && strength && strength.score > 0 ? (
        <View style={styles.meterWrap}>
          <View style={styles.bars}>
            {[1, 2, 3, 4].map((lvl) => (
              <View
                key={lvl}
                style={[
                  styles.barSegment,
                  {
                    backgroundColor:
                      lvl <= strength.score ? strengthColor : colors.borderLight,
                  },
                ]}
              />
            ))}
          </View>
          <Text style={[styles.meterLabel, { color: strengthColor }]}>
            Sécurité : {strength.label}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  eyeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  meterWrap: {
    marginTop: -spacing.sm,
    marginBottom: spacing.md,
    paddingHorizontal: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  bars: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
  },
  barSegment: {
    flex: 1,
    height: 4,
    borderRadius: radii.pill,
  },
  meterLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
