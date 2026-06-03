import React, { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,

} from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/Colors';
import { Ionicons } from '@expo/vector-icons';

interface FilterOption {
  label: string;
  value: string;
}

const APPLICATION_TYPES: FilterOption[] = [
  { label: 'All Types', value: '' },
  { label: 'Permission in Principle', value: 'pip' },
  { label: 'Full Planning', value: 'full' },
  { label: 'Householder', value: 'householder' },
  { label: 'Listed Building Consent', value: 'lbc' },
];

const STATUSES: FilterOption[] = [
  { label: 'All Statuses', value: '' },
  { label: 'Received', value: 'received' },
  { label: 'Under Validation', value: 'under validation' },
  { label: 'Validated', value: 'validated' },
  { label: 'Decision Pending', value: 'decision pending' },
  { label: 'Approved', value: 'approved' },
  { label: 'Refused', value: 'refused' },
];

const PARISHES: FilterOption[] = [
  { label: 'All Parishes', value: '' },
  { label: 'Heather', value: 'Heather' },
  { label: 'Ibstock', value: 'Ibstock' },
  { label: 'Coalville', value: 'Coalville' },
  { label: 'Ashby de la Zouch', value: 'Ashby de la Zouch' },
];

const WARDS: FilterOption[] = [
  { label: 'All Wards', value: '' },
  { label: 'Sence Valley', value: 'Sence Valley' },
  { label: 'Ibstock East', value: 'Ibstock East' },
  { label: 'Ibstock West', value: 'Ibstock West' },
];

function FilterSection({
  title,
  options,
  selected,
  onSelect,
}: {
  title: string;
  options: FilterOption[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selectedLabel = options.find((o) => o.value === selected)?.label || options[0]?.label;

  return (
    <View style={styles.filterSection}>
      <Text style={styles.filterLabel}>{title}</Text>
      <TouchableOpacity
        style={styles.dropdown}
        onPress={() => setOpen((o) => !o)}
      >
        <Text style={styles.dropdownText}>{selectedLabel}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={Colors.textSecondary} />
      </TouchableOpacity>
      {open && (
        <View style={styles.dropdownOptions}>
          {options.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[styles.option, selected === opt.value && styles.optionSelected]}
              onPress={() => { onSelect(opt.value); setOpen(false); }}
            >
              <Text style={[styles.optionText, selected === opt.value && styles.optionTextSelected]}>
                {opt.label}
              </Text>
              {selected === opt.value && (
                <Ionicons name="checkmark" size={16} color={Colors.primary} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

export default function FiltersScreen() {
  const router = useRouter();
  const [applicationType, setApplicationType] = useState('');
  const [status, setStatus] = useState('');
  const [parish, setParish] = useState('Heather');
  const [ward, setWard] = useState('');

  const handleApply = () => {
    // In a more complete implementation, these would be passed via router params or a state store
    router.back();
  };

  const handleClearAll = () => {
    setApplicationType('');
    setStatus('');
    setParish('');
    setWard('');
  };

  const hasFilters = applicationType || status || parish || ward;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Filters</Text>
        {hasFilters && (
          <TouchableOpacity onPress={handleClearAll}>
            <Text style={styles.clearAll}>Clear All</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <FilterSection
          title="Application Type"
          options={APPLICATION_TYPES}
          selected={applicationType}
          onSelect={setApplicationType}
        />
        <FilterSection
          title="Status"
          options={STATUSES}
          selected={status}
          onSelect={setStatus}
        />
        <FilterSection
          title="Parish"
          options={PARISHES}
          selected={parish}
          onSelect={setParish}
        />
        <FilterSection
          title="Ward"
          options={WARDS}
          selected={ward}
          onSelect={setWard}
        />

        <View style={styles.dateSection}>
          <Text style={styles.filterLabel}>Date Range</Text>
          <TouchableOpacity style={styles.dateRow}>
            <Text style={styles.dropdownText}>Any Time</Text>
            <Ionicons name="calendar-outline" size={16} color={Colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.applyBtn} onPress={handleApply}>
          <Text style={styles.applyBtnText}>Apply Filters</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.saveSearchBtn}>
          <Ionicons name="bookmark-outline" size={16} color={Colors.primary} />
          <Text style={styles.saveSearchText}>Save Search</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.card,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },
  clearAll: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  scroll: { padding: 16, paddingBottom: 100 },
  filterSection: {
    marginBottom: 16,
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dropdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
  },
  dropdownText: {
    fontSize: 14,
    color: Colors.text,
  },
  dropdownOptions: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: 4,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  optionSelected: {
    backgroundColor: Colors.primaryBg,
  },
  optionText: {
    fontSize: 14,
    color: Colors.text,
  },
  optionTextSelected: {
    color: Colors.primary,
    fontWeight: '600',
  },
  dateSection: { marginBottom: 16 },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    padding: 16,
    paddingBottom: 32,
    gap: 10,
  },
  applyBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  applyBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  saveSearchBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    padding: 10,
  },
  saveSearchText: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
});
