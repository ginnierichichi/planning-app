import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Share,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams, useRouter, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PlanningApplication } from '../../types';
import StatusBadge from '../../components/StatusBadge';
import TimelineItem from '../../components/TimelineItem';
import { Colors } from '../../constants/Colors';
import { fetchApplication, refreshApplication, subscribeToApp, unsubscribeFromApp } from '../../services/api';
import { isPinned, isSubscribed, setPin, setSubscribed, getDeviceId, getStoredPushToken } from '../../services/storage';

function DetailRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

export default function ApplicationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const [app, setApp] = useState<PlanningApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [data, pinned, subscribed] = await Promise.all([
        fetchApplication(id),
        isPinned(id),
        isSubscribed(id),
      ]);
      setApp({ ...data, isPinned: pinned, isTracked: subscribed });
    } catch (err) {
      Alert.alert('Error', 'Failed to load application details');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const handlePinToggle = async () => {
    if (!app) return;
    const newPinned = !app.isPinned;
    await setPin(app.id, newPinned);
    setApp({ ...app, isPinned: newPinned });
  };

  const handleTrackToggle = async () => {
    if (!app) return;
    const newTracked = !app.isTracked;
    try {
      const deviceId = await getDeviceId();
      if (newTracked) {
        const token = await getStoredPushToken();
        await subscribeToApp(deviceId, app.id, token ?? undefined);
      } else {
        await unsubscribeFromApp(deviceId, app.id);
      }
      await setSubscribed(app.id, newTracked);
      setApp({ ...app, isTracked: newTracked });
    } catch {
      Alert.alert('Error', 'Failed to update notifications. Check your backend connection.');
    }
  };

  const handleForceRefresh = async () => {
    if (!app) return;
    setIsRefreshing(true);
    try {
      await refreshApplication(app.id);
      await load();
      Alert.alert('Done', 'Application data refreshed');
    } catch {
      Alert.alert('Error', 'Refresh failed. Check your backend connection.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleShare = async () => {
    if (!app) return;
    await Share.share({
      message: `Planning Application ${app.reference}\n${app.description}\n\nStatus: ${app.status}\n${app.url}`,
      url: app.url,
      title: app.reference,
    });
  };

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!app) {
    return (
      <View style={styles.loaderContainer}>
        <Text style={styles.errorText}>Application not found</Text>
      </View>
    );
  }

  const completedSteps = app.timeline.filter((t) => t.isCompleted).length;
  const currentStep = app.timeline[completedSteps - 1];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
    >
      {/* Action bar */}
      <View style={styles.actionBar}>
        <TouchableOpacity style={styles.actionBtn} onPress={handlePinToggle}>
          <Ionicons
            name={app.isPinned ? 'bookmark' : 'bookmark-outline'}
            size={22}
            color={app.isPinned ? Colors.pinColor : Colors.textSecondary}
          />
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={handleShare}>
          <Ionicons name="share-outline" size={22} color={Colors.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={handleForceRefresh} disabled={isRefreshing}>
          {isRefreshing ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <Ionicons name="refresh" size={22} color={Colors.primary} />
          )}
        </TouchableOpacity>
      </View>

      {/* Reference + description */}
      <View style={styles.card}>
        <Text style={styles.reference}>{app.reference}</Text>
        <Text style={styles.description}>{app.description}</Text>

        <View style={styles.statusRow}>
          <StatusBadge status={app.status} />
          <Text style={styles.dateReceived}>{app.dateReceived}</Text>
        </View>

        <View style={styles.addressRow}>
          <Ionicons name="location" size={14} color={Colors.textSecondary} />
          <Text style={styles.address}>{app.address}</Text>
        </View>
      </View>

      {/* Application information */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Application Information</Text>
        <DetailRow label="Application Type" value={app.applicationType} />
        <DetailRow label="Case Officer" value={app.caseOfficer} />
        <DetailRow label="Parish" value={app.parish} />
        <DetailRow label="Ward" value={app.ward} />
        <DetailRow label="Applicant" value={app.applicant} />
        {app.agent && <DetailRow label="Agent" value={app.agent} />}
        <DetailRow label="Date Received" value={app.dateReceived} />
        {app.dateValid && <DetailRow label="Date Valid" value={app.dateValid} />}
        {app.targetDate && <DetailRow label="Target Date" value={app.targetDate} />}
      </View>

      {/* Timeline preview */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Timeline</Text>
          <TouchableOpacity onPress={() => router.push(`/timeline/${app.id}`)}>
            <Text style={styles.viewMore}>View More</Text>
          </TouchableOpacity>
        </View>

        {app.timeline.slice(0, 3).map((event, i) => (
          <TimelineItem
            key={i}
            event={event}
            isLast={i === 2 || i === app.timeline.length - 1}
            isCurrent={event === currentStep}
          />
        ))}
      </View>

      {/* Documents */}
      {app.documents.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Documents ({app.documents.length})</Text>
          {app.documents.map((doc, i) => (
            <View key={i} style={styles.docRow}>
              <Ionicons name="document-text-outline" size={16} color={Colors.primary} />
              <View style={styles.docInfo}>
                <Text style={styles.docName} numberOfLines={2}>{doc.name}</Text>
                <Text style={styles.docMeta}>{doc.type}{doc.date ? ` · ${doc.date}` : ''}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Tracking toggle */}
      <View style={styles.card}>
        <View style={styles.trackRow}>
          <View>
            <Text style={styles.trackTitle}>Stay Updated</Text>
            <Text style={styles.trackDesc}>Get notified of any changes to this application</Text>
          </View>
          <TouchableOpacity
            style={[styles.toggle, app.isTracked && styles.toggleOn]}
            onPress={handleTrackToggle}
          >
            <View style={[styles.toggleThumb, app.isTracked && styles.toggleThumbOn]} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Last checked */}
      <Text style={styles.lastChecked}>
        Last checked: {new Date(app.lastChecked).toLocaleString('en-GB', {
          day: 'numeric', month: 'short', year: 'numeric',
          hour: '2-digit', minute: '2-digit',
        })}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 50 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: 16, color: Colors.textSecondary },
  actionBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 4,
    marginBottom: 12,
  },
  actionBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 14,
  },
  reference: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.primary,
    marginBottom: 8,
  },
  description: {
    fontSize: 15,
    color: Colors.text,
    lineHeight: 22,
    marginBottom: 12,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  dateReceived: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  addressRow: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'flex-start',
  },
  address: {
    flex: 1,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 12,
  },
  detailLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    flex: 1,
  },
  detailValue: {
    fontSize: 13,
    color: Colors.text,
    fontWeight: '500',
    flex: 1.5,
    textAlign: 'right',
  },
  viewMore: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  docRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    alignItems: 'flex-start',
  },
  docInfo: { flex: 1 },
  docName: {
    fontSize: 13,
    color: Colors.text,
    fontWeight: '500',
  },
  docMeta: {
    fontSize: 11,
    color: Colors.textLight,
    marginTop: 2,
  },
  trackRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  trackTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 3,
  },
  trackDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    maxWidth: 220,
  },
  toggle: {
    width: 51,
    height: 31,
    borderRadius: 16,
    backgroundColor: Colors.border,
    padding: 3,
    justifyContent: 'center',
  },
  toggleOn: {
    backgroundColor: Colors.primary,
  },
  toggleThumb: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleThumbOn: {
    transform: [{ translateX: 20 }],
  },
  lastChecked: {
    fontSize: 11,
    color: Colors.textLight,
    textAlign: 'center',
    marginTop: 4,
  },
});
