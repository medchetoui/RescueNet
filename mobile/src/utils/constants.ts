import {
  DangerLevelValue,
  IncidentCategoryCode,
  IncidentStatus,
  InjuriesValue,
  ReportingCapacity,
} from '../models/types';

export const REPORTING_CAPACITIES: Array<{
  value: ReportingCapacity;
  label: string;
  description: string;
}> = [
  {
    value: 'victime',
    label: 'Victime',
    description: 'Je suis directement impliqué(e) dans l’incident.',
  },
  {
    value: 'temoin',
    label: 'Témoin',
    description: 'J’observe la situation à proximité.',
  },
  {
    value: 'tiers',
    label: 'Tiers',
    description: 'Je signale pour une autre personne, éventuellement à distance.',
  },
];

export const INCIDENT_CATEGORIES: Array<{
  code: IncidentCategoryCode;
  label: string;
  icon: string;
}> = [
  { code: 'circulation', label: 'Circulation', icon: 'car-outline' },
  { code: 'incendie', label: 'Incendie', icon: 'flame-outline' },
  { code: 'inondation', label: 'Inondation', icon: 'water-outline' },
  { code: 'accident_domestique', label: 'Accident domestique', icon: 'home-outline' },
  { code: 'urgence_medicale', label: 'Urgence médicale', icon: 'medkit-outline' },
  { code: 'autre_danger', label: 'Autre danger', icon: 'warning-outline' },
];

export const INJURIES_OPTIONS: Array<{ value: InjuriesValue; label: string }> = [
  { value: 'oui', label: 'Oui' },
  { value: 'non', label: 'Non' },
  { value: 'inconnu', label: 'Inconnu' },
];

export const DANGER_OPTIONS: Array<{ value: DangerLevelValue; label: string }> = [
  { value: 'faible', label: 'Faible' },
  { value: 'modere', label: 'Modéré' },
  { value: 'eleve', label: 'Élevé' },
  { value: 'inconnu', label: 'Inconnu' },
];

export const STATUS_LABELS: Record<IncidentStatus, string> = {
  nouveau: 'Nouveau signalement',
  en_verification: 'En cours de vérification',
  intervention_demandee: 'Intervention demandée',
  equipe_affectee: 'Équipe affectée',
  intervention_en_cours: 'Intervention en cours',
  intervention_terminee: 'Intervention terminée',
  cloture: 'Incident clôturé',
  rejete: 'Signalement rejeté',
  doublon: 'Doublon',
};

export const HISTORY_ACTION_LABELS: Record<string, string> = {
  signalement_recu: 'Signalement reçu par RescueNet',
  transition_en_verification: 'Vérification ouverte par la coordination',
  transition_intervention_demandee: 'Intervention demandée',
  transition_equipe_affectee: 'Équipe d’intervention affectée',
  transition_intervention_en_cours: 'Prise en charge démarrée',
  transition_intervention_terminee: 'Fin d’intervention confirmée',
  transition_cloture: 'Incident clôturé',
  transition_rejete: 'Signalement rejeté',
  transition_doublon: 'Classé comme doublon',
  correction_coordinateur: 'Correction motivée du dossier',
  mission_observation: 'Observation terrain',
  ai_analyse_terminee: 'Analyse IA indicative générée',
  ai_analyse_indisponible: 'Analyse IA indisponible',
  ai_decision_accepted: 'Avis IA accepté par le coordinateur',
  ai_decision_modified: 'Avis IA rectifié par le coordinateur',
  ai_decision_rejected: 'Avis IA rejeté par le coordinateur',
};

export function formatCasablancaDate(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('fr-MA', {
      timeZone: 'Africa/Casablanca',
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const PROTOTYPE_DISCLAIMER =
  'RescueNet est un prototype universitaire d’assistance et de coordination. Il ne remplace pas les services officiels de secours.';

export const EMERGENCY_CALL_WARNING =
  'En cas d’urgence réelle, restez à distance du danger et appelez directement les services compétents.';
