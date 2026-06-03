import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { PlanningApplication } from '../../types';
import TimelineItem from '../../components/TimelineItem';
import { Colors } from '../../constants/Colors';
import { fetchApplication, subscribeToApp, unsubscribeFromApp } from '../../services/api';
import { isSubscribed, setSubscribed, getDeviceId, getStoredPushToken } from '../../services/storage';

export default function TimelineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [app, setApp] = useState<PlanningApplication | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [data, subscribed] = await Promise.all([
        fetchApplication(id),
        isSubscribed(id),
      ]);
      setApp({ ...data, isTracked: subscribed });
    } catch {
      Alert.alert('Error', 'Failed to load timeline');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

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
    } catch {}
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!app) {
    return (
      <View style={styles.loader}>
        <Text style={styles.errorText}>Application not found</Text>
      </View>
    );
  }

  const completedCount = app.timeline.filter((t) => t.isCompleted).length;
  const currentStep = app.timeline[completedCount - 1];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header info */}
      <View style={styles.infoCard}>
        <Text style={styles.reference}>{app.reference}</Text>
        <Text style={styles.description} numberOfLines={2}>{app.description}</Text>
      </View>

      {/* Progress */}
      <View style={styles.progressCard}>
        <Text style={styles.progressLabel}>Progress</Text>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${(completedCount / app.timeline.length) * 100}%` },
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          {completedCount} of {app.timeline.length} stages complete
        </Text>
      </View>

      {/* Timeline */}
      <View style={styles.timelineCard}>
        {app.timeline.map((event, i) => (
          <TimelineItem
            key={i}
            event={event}
            isLast={i === app.timeline.length - 1}
            isCurrent={event === currentStep}
          />
        ))}
      </View>

      {/* Stay Updated */}
      <View style={styles.trackCard}>
        <View style={styles.trackRow}>
          <View style={styles.trackInfo}>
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 50 },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: Colors.textSecondary, fontSize: 16 },
  infoCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  reference: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.primary,
    marginBottom: 6,
  },
  description: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  progressCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  progressBar: {
    height: 8,
    backgroundColor: Colors.border,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 4,
  },
  progressText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  timelineCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  trackCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  trackRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  trackInfo: { flex: 1, marginRight: 16 },
  trackTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 3,
  },
  trackDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  toggle: {
    width: 51,
    height: 31,
    borderRadius: 16,
    backgroundColor: Colors.border,
    padding: 3,
    justifyContent: 'center',
  },
  toggleOn: { backgroundColor: Colors.primary },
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
  toggleThumbOn: { transform: [{ translateX: 20 }] },
});
