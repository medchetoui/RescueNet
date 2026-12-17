import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Marker, Callout } from 'react-native-maps';
import { IncidentStatus } from '../models/types';
import { colors } from '../theme';
import { formatCasablancaDate, STATUS_LABELS } from '../utils/constants';

interface Props {
  coordinate: { latitude: number; longitude: number };
  reference: string;
  categoryLabel: string;
  status: IncidentStatus;
  receivedAt: string;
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
      pinColor={pinColor}
      draggable={draggable}
      onDragEnd={(e) => onDragEnd?.(e.nativeEvent.coordinate)}
    >
      <Callout onPress={onPressCallout}>
        <View style={styles.callout}>
          <Text style={styles.ref}>{reference}</Text>
          <Text style={styles.cat}>{categoryLabel}</Text>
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
