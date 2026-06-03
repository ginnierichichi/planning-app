import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { getStatusColor } from '../constants/Colors';

interface Props {
  status: string;
  size?: 'sm' | 'md';
}

export default function StatusBadge({ status, size = 'md' }: Props) {
  const colors = getStatusColor(status);
  return (
    <View style={[styles.badge, { backgroundColor: colors.bg }, size === 'sm' && styles.badgeSm]}>
      <Text style={[styles.text, { color: colors.text }, size === 'sm' && styles.textSm]}>
        {status}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  badgeSm: {
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  textSm: {
    fontSize: 11,
  },
});
