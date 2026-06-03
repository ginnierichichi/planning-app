import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { PlanningApplication } from '../types';
import StatusBadge from './StatusBadge';
import { Colors } from '../constants/Colors';

interface Props {
  application: PlanningApplication;
  onPinToggle?: (id: string, isPinned: boolean) => void;
  showPinButton?: boolean;
}

export default function ApplicationCard({ application, onPinToggle, showPinButton = true }: Props) {
  const router = useRouter();

  const handlePress = () => {
    router.push(`/application/${application.id}`);
  };

  const handlePinPress = () => {
    onPinToggle?.(application.id, !application.isPinned);
  };

  const shortAddress = application.address.split(',').slice(0, 2).join(',').trim();

  return (
    <TouchableOpacity style={styles.card} onPress={handlePress} activeOpacity={0.7}>
      <View style={styles.header}>
        <Text style={styles.reference}>{application.reference}</Text>
        {showPinButton && (
          <TouchableOpacity onPress={handlePinPress} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons
              name={application.isPinned ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={application.isPinned ? Colors.pinColor : Colors.textLight}
            />
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.description} numberOfLines={3}>
        {application.description}
      </Text>

      <View style={styles.addressRow}>
        <Ionicons name="location-outline" size={13} color={Colors.textSecondary} />
        <Text style={styles.address} numberOfLines={1}>
          {shortAddress}
        </Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.date}>{application.dateReceived}</Text>
        <StatusBadge status={application.status} size="sm" />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  reference: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 0.2,
  },
  description: {
    fontSize: 13,
    color: Colors.text,
    lineHeight: 19,
    marginBottom: 8,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginBottom: 10,
  },
  address: {
    fontSize: 12,
    color: Colors.textSecondary,
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  date: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
});
