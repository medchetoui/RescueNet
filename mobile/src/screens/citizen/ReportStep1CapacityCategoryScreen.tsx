import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Card,
  StaggeredView,
  EmergencyCallBar,
  PrimaryButton,
  SelectField,
} from '../../components';
import { useDrafts } from '../../contexts/DraftsContext';
import { IncidentCategoryCode, ReportingCapacity } from '../../models/types';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemeColors, radii, spacing, typography } from '../../theme';
import { INCIDENT_CATEGORIES, REPORTING_CAPACITIES } from '../../utils/constants';

type Props = NativeStackScreenProps<any, 'ReportStep1'>;

export function ReportStep1CapacityCategoryScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  const { createNewDraft } = useDrafts();
  const [capacity, setCapacity] = useState<ReportingCapacity>('temoin');
  const [category, setCategory] = useState<IncidentCategoryCode>('circulation');
  const [busy, setBusy] = useState(false);

  const handleContinue = async () => {
    setBusy(true);
    try {
      const draft = await createNewDraft(capacity, category);
      navigation.navigate('ReportStep2', { draftId: draft.localId });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <EmergencyCallBar
        onOpenDirectory={() => navigation.navigate('ContactsDirectory')}
      />

      <Text style={styles.stepLabel}>Étape 1 / 4 — Qualité et nature</Text>

      <StaggeredView delay={60}>
        <Card>
          <SelectField
            label="Votre rôle"
            options={REPORTING_CAPACITIES}
            value={capacity}
            onChange={setCapacity}
          />

          <Text style={styles.catHeader}>Catégorie d’incident</Text>
          <View style={styles.catGrid}>
            {INCIDENT_CATEGORIES.map((item) => {
              const selected = item.code === category;
              return (
                <TouchableOpacity
                  key={item.code}
                  onPress={() => setCategory(item.code)}
                  style={[styles.catCard, selected && styles.catCardSelected]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <Ionicons
                    name={item.icon as keyof typeof Ionicons.glyphMap}
                    size={24}
                    color={selected ? colors.navy : colors.textSecondary}
                  />
                  <Text style={[styles.catText, selected && styles.catTextSelected]}>
                    {item.code === 'circulation' ? 'Accident' : item.code === 'urgence_medicale' ? 'Médical' : item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <PrimaryButton
            title="Continuer"
            onPress={handleContinue}
            loading={busy}
            style={styles.nextBtn}
          />
        </Card>
      </StaggeredView>
    </ScrollView>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  stepLabel: { fontSize: 13, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.sm },
  catHeader: { ...typography.label, color: colors.textPrimary, marginBottom: spacing.sm },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  catCard: {
    flexBasis: '46%',
    flexGrow: 1,
    minWidth: 110,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.sm,
    alignItems: 'center',
    gap: spacing.xs,
  },
  catCardSelected: {
    borderColor: colors.navy,
    backgroundColor: colors.navySoft,
    borderWidth: 1.5,
  },
  catText: { fontSize: 13, fontWeight: '600', color: colors.textPrimary, textAlign: 'center' },
  catTextSelected: { color: colors.textPrimary, fontWeight: '800' },
  nextBtn: { marginTop: spacing.lg },
});
