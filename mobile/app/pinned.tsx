import React, { useState, useEffect, useCallback } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  FlatList,
  StyleSheet,

  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { PlanningApplication } from '../types';
import ApplicationCard from '../components/ApplicationCard';
import { Colors } from '../constants/Colors';
import { fetchApplications } from '../services/api';
import { mergePreferences, setPin } from '../services/storage';
import { Ionicons } from '@expo/vector-icons';

export default function PinnedScreen() {
  const [applications, setApplications] = useState<PlanningApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await fetchApplications();
      const merged = await mergePreferences(data);
      setApplications(merged.filter((a) => a.isPinned));
    } catch {}
    finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  const handlePinToggle = async (id: string, pinned: boolean) => {
    await setPin(id, pinned);
    if (!pinned) {
      setApplications((prev) => prev.filter((a) => a.id !== id));
    }
  };

  if (loading) {
    return <ActivityIndicator style={styles.loader} size="large" color={Colors.primary} />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={applications}
        keyExtractor={(a) => a.id}
        renderItem={({ item }) => (
          <ApplicationCard application={item} onPinToggle={handlePinToggle} />
        )}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="bookmark-outline" size={48} color={Colors.textLight} />
            <Text style={styles.emptyTitle}>No pinned applications</Text>
            <Text style={styles.emptyText}>Pin applications from the search screen to see them here</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  list: { padding: 16, paddingBottom: 40 },
  loader: { flex: 1, justifyContent: 'center' },
  empty: { alignItems: 'center', marginTop: 80, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: Colors.textSecondary },
  emptyText: { fontSize: 13, color: Colors.textLight, textAlign: 'center', maxWidth: 240 },
});
