import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import { ThemeColors, radii, spacing, typography } from '../theme';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
}

interface Props<T extends string = string> {
  label: string;
  options: Array<SelectOption<T>>;
  value: T | null | undefined;
  onChange: (value: T) => void;
  error?: string;
  horizontal?: boolean;
}

export function SelectField<T extends string = string>({
  label,
  options,
  value,
  onChange,
  error,
  horizontal = false,
}: Props<T>) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.optionsWrap, horizontal && styles.rowWrap]}>
        {options.map((opt) => {
          const selected = opt.value === value;
          return (
            <TouchableOpacity
              key={opt.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(opt.value)}
              style={[
                styles.option,
                horizontal && styles.optionCompact,
                selected && styles.optionSelected,
              ]}
            >
              <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>
                {opt.label}
              </Text>
              {opt.description ? (
                <Text
                  style={[
                    styles.optionDesc,
                    selected && styles.optionDescSelected,
                  ]}
                >
                  {opt.description}
                </Text>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  label: {
    ...typography.label, color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  optionsWrap: {
    gap: spacing.sm,
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  option: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  optionCompact: {
    minWidth: 92,
    paddingVertical: spacing.sm,
  },
  optionSelected: {
    borderColor: colors.navy,
    backgroundColor: colors.navySoft,
    borderWidth: 1.5,
  },
  optionLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  optionLabelSelected: {
    color: colors.textPrimary,
  },
  optionDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  optionDescSelected: {
    color: colors.textPrimary,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    marginTop: spacing.xs,
  },
});
