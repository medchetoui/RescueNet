import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { IncidentStatus, RescueTeamType } from '../models/types';
import { TeamTypeBadge } from './TeamTypeBadge';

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

export function MapMarker({ reference, categoryLabel, teamType, onPressCallout }: Props) {
  return (
    <TouchableOpacity onPress={onPressCallout}>
      <View>
        <Text>
          {reference} — {categoryLabel}
        </Text>
        {teamType ? <TeamTypeBadge teamType={teamType} /> : null}
      </View>
    </TouchableOpacity>
  );
}
