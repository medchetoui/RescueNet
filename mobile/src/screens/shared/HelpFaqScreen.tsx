import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, EmergencyCallBar, StaggeredView } from '../../components';
import { useTheme } from '../../contexts/ThemeContext';
import { spacing, typography } from '../../theme';

const questions = [
  {
    title: 'Que faire en urgence réelle ?',
    answer: 'Appelez directement les secours. « Appeler » ouvre le téléphone sans numéro prérempli. Composez le numéro local des secours.',
  },
  {
    title: 'RescueNet est-il officiel ?',
    answer: 'Non. RescueNet est un prototype universitaire. Un accusé de réception ne confirme aucune intervention des secours.',
  },
  {
    title: 'Comment signaler sans compte ?',
    answer: 'Sur l’accueil, choisissez « Signaler sans compte ». Indiquez votre rôle, la catégorie, les faits et le lieu. Vérifiez puis envoyez. La photo est facultative.',
  },
  {
    title: 'Comment suivre mon signalement ?',
    answer: 'Après réception, gardez la référence et la preuve secrète affichées. Depuis l’accueil, ouvrez « Suivi invité ». Touchez une référence enregistrée ou saisissez les deux valeurs puis choisissez « Consulter le statut public ».',
  },
  {
    title: 'Que faire si je perds ma preuve ?',
    answer: 'Vérifiez les références conservées sur cet appareil dans « Suivi invité ». Sans la preuve secrète, la référence seule ne permet pas le suivi. Ne partagez jamais cette preuve.',
  },
];

export function HelpFaqScreen() {
  const { colors } = useTheme();
  const [open, setOpen] = useState<number | null>(null);

  return (
    <ScrollView contentContainerStyle={[styles.page, { backgroundColor: colors.background }]}>
      <EmergencyCallBar />
      {questions.map(({ title, answer }, index) => {
        const expanded = open === index;
        return (
          <StaggeredView key={title} delay={index * 40}>
            <Card style={styles.card}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => setOpen(expanded ? null : index)}
                style={styles.row}
              >
                <Text style={[styles.question, { color: colors.textPrimary }]}>{title}</Text>
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
              </TouchableOpacity>
              {expanded && <Text style={[styles.answer, { color: colors.textSecondary }]}>{answer}</Text>}
            </Card>
          </StaggeredView>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, padding: spacing.md },
  card: { marginBottom: spacing.sm, paddingVertical: spacing.xs },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  question: { ...typography.subtitle, flex: 1, paddingVertical: spacing.sm },
  answer: { ...typography.body, paddingBottom: spacing.md },
});
