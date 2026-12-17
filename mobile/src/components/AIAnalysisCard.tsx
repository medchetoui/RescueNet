import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AIAnalysisItem } from '../models/types';
import { colors, radii, spacing, typography } from '../theme';
import { SecondaryButton } from './SecondaryButton';

interface Props {
  analysis: AIAnalysisItem | undefined;
  onAccept?: (analysis: AIAnalysisItem) => void;
  onModify?: (analysis: AIAnalysisItem) => void;
  onReject?: (analysis: AIAnalysisItem) => void;
  onReprocess?: () => void;
  busy?: boolean;
}

export function AIAnalysisCard({
  analysis,
  onAccept,
  onModify,
  onReject,
  onReprocess,
  busy = false,
}: Props) {
  if (!analysis) {
    return (
      <View style={styles.card}>
        <Text style={styles.header}>Avis indicatif Ollama (Qwen)</Text>
        <Text style={styles.muted}>Aucune analyse disponible pour ce dossier.</Text>
        {onReprocess ? (
          <SecondaryButton
            title="Lancer l’analyse IA"
            onPress={onReprocess}
            disabled={busy}
            style={styles.reprocessBtn}
          />
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.header}>Avis indicatif IA ({analysis.model_name})</Text>
        <Text style={styles.statusChip}>
          {analysis.is_outdated
            ? 'Avis obsolète'
            : analysis.status === 'completed'
            ? 'Disponible'
            : analysis.status === 'pending'
            ? 'En cours'
            : analysis.status === 'not_applicable'
            ? 'Non applicable'
            : 'Avis indisponible'}
        </Text>
      </View>

      <Text style={styles.disclaimer}>
        Cet avis est consultatif : seul le coordinateur décide de la qualification et de l’intervention.
      </Text>

      {analysis.status === 'completed' || analysis.is_outdated ? (
        <>
          <Text style={styles.field}>
            <Text style={styles.bold}>Catégorie suggérée : </Text>
            {analysis.suggested_category}
          </Text>
          <Text style={styles.field}>
            <Text style={styles.bold}>Priorité indicative : </Text>
            {analysis.indicative_priority}
          </Text>
          <Text style={styles.field}>
            <Text style={styles.bold}>Résumé : </Text>
            {analysis.summary}
          </Text>
          {analysis.justification ? (
            <Text style={styles.field}>
              <Text style={styles.bold}>Justification : </Text>
              {analysis.justification}
            </Text>
          ) : null}

          {analysis.known_facts.length > 0 ? (
            <View style={styles.listBlock}>
              <Text style={styles.bold}>Faits relevés :</Text>
              {analysis.known_facts.map((f, idx) => (
                <Text key={idx} style={styles.bullet}>
                  • {f}
                </Text>
              ))}
            </View>
          ) : null}

          {analysis.unknown_information.length > 0 ? (
            <View style={styles.listBlock}>
              <Text style={styles.bold}>Informations inconnues / à vérifier :</Text>
              {analysis.unknown_information.map((u, idx) => (
                <Text key={idx} style={styles.bullet}>
                  • {u}
                </Text>
              ))}
            </View>
          ) : null}

          <View style={styles.decisionBox}>
            <Text style={styles.bold}>
              Décision humaine :{' '}
              {analysis.human_decision === 'pending'
                ? 'En attente de revue'
                : analysis.human_decision}
            </Text>
            {analysis.human_decision_note ? (
              <Text style={styles.muted}>Note : {analysis.human_decision_note}</Text>
            ) : null}
          </View>

          {onAccept && onModify && onReject ? (
            <View style={styles.actionRow}>
              <SecondaryButton
                title="Accepter"
                onPress={() => onAccept(analysis)}
                disabled={busy}
                style={styles.actionBtn}
              />
              <SecondaryButton
                title="Modifier"
                onPress={() => onModify(analysis)}
                disabled={busy}
                style={styles.actionBtn}
              />
              <SecondaryButton
                title="Rejeter"
                tone="danger"
                onPress={() => onReject(analysis)}
                disabled={busy}
                style={styles.actionBtn}
              />
            </View>
          ) : null}
        </>
      ) : (
        <Text style={styles.muted}>
          {analysis.error_reason || 'Analyse non disponible pour le moment.'}
        </Text>
      )}

      {onReprocess ? (
        <SecondaryButton
          title="Relancer l’analyse Ollama"
          onPress={onReprocess}
          disabled={busy}
          style={styles.reprocessBtn}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.navySoft,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  header: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.navy,
    flex: 1,
  },
  statusChip: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.navy,
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  disclaimer: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
    fontStyle: 'italic',
  },
  field: {
    ...typography.body,
    fontSize: 14,
    marginBottom: 4,
  },
  bold: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  listBlock: {
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  bullet: {
    fontSize: 13,
    color: colors.textPrimary,
    marginLeft: spacing.sm,
  },
  decisionBox: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
  },
  muted: {
    ...typography.caption,
    marginTop: 4,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  actionBtn: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: spacing.xs,
  },
  reprocessBtn: {
    marginTop: spacing.sm,
    minHeight: 40,
  },
});
