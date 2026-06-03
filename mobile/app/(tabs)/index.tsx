import React, { useState, useEffect, useCallback } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,

  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { PlanningApplication } from '../../types';
import ApplicationCard from '../../components/ApplicationCard';
import BottomSheet from '../../components/BottomSheet';
import { Colors } from '../../constants/Colors';
import { fetchApplications, addApplication } from '../../services/api';
import { mergePreferences, setPin } from '../../services/storage';

type TabType = 'all' | 'pinned' | 'recent';

export default function SearchScreen() {
  const router = useRouter();
  const [applications, setApplications] = useState<PlanningApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [addInput, setAddInput] = useState('');
  const [addLoading, setAddLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await fetchApplications();
      const merged = await mergePreferences(data);
      setApplications(merged);
    } catch (err) {
      console.error('Failed to load applications:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const handlePinToggle = async (id: string, isPinned: boolean) => {
    await setPin(id, isPinned);
    setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, isPinned } : a)));
  };

  const handleAddApplication = async () => {
    const trimmed = addInput.trim();
    if (!trimmed) return;
    setAddLoading(true);
    try {
      const isUrl = trimmed.startsWith('http');
      const newApp = await addApplication(
        isUrl ? { url: trimmed } : { reference: trimmed }
      );
      setApplications((prev) => [newApp, ...prev]);
      setAddInput('');
      setAddModalVisible(false);
      Alert.alert('Added', `${newApp.reference} is now being tracked`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not add application. Check the reference or URL.';
      Alert.alert('Error', msg);
    } finally {
      setAddLoading(false);
    }
  };

  const filtered = applications
    .filter((a) => {
      if (activeTab === 'pinned') return a.isPinned;
      if (activeTab === 'recent') {
        const recent = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        return new Date(a.lastChanged) > recent;
      }
      return true;
    })
    .filter((a) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        a.reference.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.address.toLowerCase().includes(q) ||
        a.status.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const da = new Date(a.lastChanged).getTime();
      const db = new Date(b.lastChanged).getTime();
      return sortOrder === 'desc' ? db - da : da - db;
    });

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Planning Applications</Text>
      </View>

      {/* Search bar */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color={Colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search applications, addresses..."
            placeholderTextColor={Colors.textLight}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color={Colors.textLight} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={styles.filterBtn} onPress={() => router.push('/filters')}>
          <Ionicons name="options" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        {(['all', 'pinned', 'recent'] as TabType[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Results header */}
      <View style={styles.resultsRow}>
        <Text style={styles.resultsCount}>{filtered.length} result{filtered.length !== 1 ? 's' : ''}</Text>
        <TouchableOpacity
          style={styles.sortBtn}
          onPress={() => setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
        >
          <Text style={styles.sortText}>Sort </Text>
          <Ionicons
            name={sortOrder === 'desc' ? 'chevron-down' : 'chevron-up'}
            size={14}
            color={Colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} size="large" color={Colors.primary} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(a) => a.id}
          renderItem={({ item }) => (
            <ApplicationCard
              application={item}
              onPinToggle={handlePinToggle}
            />
          )}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="document-outline" size={48} color={Colors.textLight} />
              <Text style={styles.emptyTitle}>No applications found</Text>
              <Text style={styles.emptyText}>
                {searchQuery ? 'Try a different search term' : 'Add an application to get started'}
              </Text>
            </View>
          }
        />
      )}

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={() => setAddModalVisible(true)}>
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>

      {/* Add Application — overlay fades in, sheet slides up independently */}
      <BottomSheet
        visible={addModalVisible}
        onClose={() => { setAddModalVisible(false); setAddInput(''); }}
      >
        <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>Track New Application</Text>

          {/* Option 1: Browse the portal in-app */}
          <TouchableOpacity
            style={styles.browseBtn}
            onPress={() => { setAddModalVisible(false); router.push('/portal-search'); }}
          >
            <Ionicons name="search" size={18} color={Colors.primary} />
            <View style={styles.browseBtnText}>
              <Text style={styles.browseBtnTitle}>Search the Planning Portal</Text>
              <Text style={styles.browseBtnSub}>Opens the NW Leics portal — tap any application to add it</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textLight} />
          </TouchableOpacity>

          <View style={styles.orDivider}>
            <View style={styles.orLine} />
            <Text style={styles.orText}>or paste a direct URL</Text>
            <View style={styles.orLine} />
          </View>

          {/* Option 2: Paste URL directly */}
          <TextInput
            style={styles.modalInput}
            placeholder="https://plans.nwleics.gov.uk/...keyVal=XXXX"
            placeholderTextColor={Colors.textLight}
            value={addInput}
            onChangeText={setAddInput}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <View style={styles.modalButtons}>
            <TouchableOpacity
              style={[styles.modalBtn, styles.modalBtnSecondary]}
              onPress={() => { setAddModalVisible(false); setAddInput(''); }}
            >
              <Text style={styles.modalBtnSecondaryText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalBtn, styles.modalBtnPrimary, (!addInput.includes('keyVal') || addLoading) && styles.btnDisabled]}
              onPress={handleAddApplication}
              disabled={!addInput.includes('keyVal') || addLoading}
            >
              {addLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.modalBtnPrimaryText}>Track Application</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.primaryDark,
    letterSpacing: -0.3,
  },
  searchRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 10,
    alignItems: 'center',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.text,
  },
  filterBtn: {
    backgroundColor: Colors.primary,
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginRight: 8,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: Colors.primary,
  },
  tabText: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  tabTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  resultsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  resultsCount: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sortText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  loader: {
    marginTop: 60,
  },
  empty: {
    alignItems: 'center',
    marginTop: 80,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  emptyText: {
    fontSize: 13,
    color: Colors.textLight,
    textAlign: 'center',
    maxWidth: 240,
  },
  fab: {
    position: 'absolute',
    bottom: 90,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 5,
  },
  modalSheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: Colors.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: 18,
  },
  browseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.primaryBg,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.primaryLight + '40',
  },
  browseBtnText: { flex: 1 },
  browseBtnTitle: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  browseBtnSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  orDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  orLine: { flex: 1, height: 1, backgroundColor: Colors.border },
  orText: { fontSize: 12, color: Colors.textLight },
  modalInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 14,
    fontSize: 13,
    color: Colors.text,
    backgroundColor: Colors.background,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalBtnPrimary: {
    backgroundColor: Colors.primary,
  },
  modalBtnSecondary: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalBtnPrimaryText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  modalBtnSecondaryText: {
    color: Colors.textSecondary,
    fontWeight: '600',
    fontSize: 15,
  },
  btnDisabled: {
    opacity: 0.6,
  },
});
