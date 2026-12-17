import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { IncidentStatus } from '../models/types';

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

export function MapMarker({ reference, categoryLabel, onPressCallout }: Props) {
  return (
    <TouchableOpacity onPress={onPressCallout}>
      <View>
        <Text>
          {reference} — {categoryLabel}
        </Text>
      </View>
    </TouchableOpacity>
  );
}
