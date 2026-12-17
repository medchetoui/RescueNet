import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { EmptyState, ErrorState, LoadingState, SecondaryButton } from '../../components';
import { NotificationItem } from '../../models/types';
import { extractApiErrorMessage } from '../../services/api';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/contactsService';
import { colors, radii, spacing, typography } from '../../theme';
import { formatCasablancaDate } from '../../utils/constants';

type Props = NativeStackScreenProps<any, 'Notifications'>;

export function NotificationsScreen({ navigation }: Props) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const resp = await fetchNotifications();
      setItems(resp.results);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Impossible de charger les avis internes.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleOpen = async (item: NotificationItem) => {
    if (!item.is_read) {
      markNotificationRead(item.id).catch(() => undefined);
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
    }
    if (item.incident_id) {
      navigation.navigate('IncidentDetail', { incidentId: item.incident_id });
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
    >
      <View style={styles.headerRow}>
        <Text style={styles.title}>Avis internes</Text>
        {items.some((n) => !n.is_read) ? (
          <SecondaryButton
            title="Tout marquer lu"
            onPress={async () => {
              await markAllNotificationsRead();
              setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
            }}
          />
        ) : null}
      </View>

      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => load()} /> : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState
          title="Aucun avis pour le moment"
          subtitle="Les mises à jour de vos dossiers et missions apparaîtront ici."
          icon="notifications-outline"
        />
      ) : null}

      {items.map((item) => (
        <TouchableOpacity
          key={item.id}
          onPress={() => handleOpen(item)}
          style={[styles.card, !item.is_read && styles.unread]}
        >
          <Text style={styles.itemTitle}>{item.title}</Text>
          <Text style={styles.itemMsg}>{item.message}</Text>
          <Text style={styles.date}>{formatCasablancaDate(item.created_at)}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.background, flexGrow: 1 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: { ...typography.title, color: colors.navy },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  unread: {
    borderColor: colors.navy,
    backgroundColor: colors.navySoft,
  },
  itemTitle: { fontWeight: '700', color: colors.textPrimary, fontSize: 15 },
  itemMsg: { ...typography.body, fontSize: 14, marginTop: 2 },
  date: { fontSize: 12, color: colors.textMuted, marginTop: spacing.xs },
});
