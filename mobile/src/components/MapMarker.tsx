import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Marker, Callout } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { IncidentStatus, RescueTeamType } from '../models/types';
import { colors } from '../theme';
import { formatCasablancaDate, STATUS_LABELS } from '../utils/constants';
import { TEAM_TYPE_PRESENTATION, TeamTypeBadge } from './TeamTypeBadge';

interface Props {
  coordinate: { latitude: number; longitude: number };
  reference: string;
  categoryLabel: string;
  status: IncidentStatus;
  receivedAt: string;
  teamType?: RescueTeamType;
  onPressCallout?: () => void;
  draggable?: boolean;
  onDragEnd?: (coord: { latitude: number; longitude: number }) => void;
}

export function MapMarker({
  coordinate,
  reference,
  categoryLabel,
  status,
  receivedAt,
  teamType,
  onPressCallout,
  draggable = false,
  onDragEnd,
}: Props) {
  const pinColor =
    status === 'nouveau' || status === 'en_verification'
      ? colors.warning
      : status === 'cloture'
      ? colors.success
      : colors.danger;

  return (
    <Marker
      coordinate={coordinate}
      pinColor={teamType ? undefined : pinColor}
      draggable={draggable}
      onDragEnd={(e) => onDragEnd?.(e.nativeEvent.coordinate)}
    >
      {teamType ? (
        <View style={[styles.teamPin, { backgroundColor: pinColor }]}>
          <Ionicons
            name={TEAM_TYPE_PRESENTATION[teamType].icon}
            size={19}
            color="#FFFFFF"
          />
        </View>
      ) : null}
      <Callout onPress={onPressCallout}>
        <View style={styles.callout}>
          <Text style={styles.ref}>{reference}</Text>
          <Text style={styles.cat}>{categoryLabel}</Text>
          {teamType ? <TeamTypeBadge teamType={teamType} /> : null}
          <Text style={styles.meta}>{STATUS_LABELS[status] || status}</Text>
          <Text style={styles.meta}>{formatCasablancaDate(receivedAt)}</Text>
          {onPressCallout ? <Text style={styles.link}>Ouvrir le dossier →</Text> : null}
        </View>
      </Callout>
    </Marker>
  );
}

const styles = StyleSheet.create({
  callout: {
    minWidth: 160,
    padding: 4,
    gap: 3,
  },
  teamPin: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    elevation: 4,
  },
  ref: {
    fontWeight: '700',
    color: colors.navy,
    fontSize: 13,
  },
  cat: {
    fontWeight: '600',
    fontSize: 13,
    marginTop: 2,
  },
  meta: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  link: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.info,
    marginTop: 4,
  },
});
