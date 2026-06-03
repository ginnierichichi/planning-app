import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TimelineEvent } from '../types';
import { Colors } from '../constants/Colors';

interface Props {
  event: TimelineEvent;
  isLast: boolean;
  isCurrent?: boolean;
}

export default function TimelineItem({ event, isLast, isCurrent = false }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.leftCol}>
        <View
          style={[
            styles.dot,
            event.isCompleted && styles.dotCompleted,
            isCurrent && styles.dotCurrent,
          ]}
        >
          {event.isCompleted && (
            <Ionicons name="checkmark" size={12} color="#fff" />
          )}
        </View>
        {!isLast && <View style={[styles.connector, event.isCompleted && styles.connectorCompleted]} />}
      </View>

      <View style={[styles.content, !isLast && styles.contentWithConnector]}>
        {event.date ? (
          <Text style={styles.date}>{event.date}</Text>
        ) : (
          <Text style={[styles.date, styles.datePending]}>Pending</Text>
        )}
        <Text style={[styles.title, !event.isCompleted && styles.titlePending]}>
          {event.title}
        </Text>
        <Text style={[styles.description, !event.isCompleted && styles.descriptionPending]}>
          {event.description}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
  },
  leftCol: {
    alignItems: 'center',
    width: 28,
    marginRight: 14,
  },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.timelinePending,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.timelinePending,
  },
  dotCompleted: {
    backgroundColor: Colors.timelineComplete,
    borderColor: Colors.timelineComplete,
  },
  dotCurrent: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
    borderWidth: 3,
  },
  connector: {
    width: 2,
    flex: 1,
    minHeight: 20,
    backgroundColor: Colors.timelineConnector,
    marginTop: 2,
  },
  connectorCompleted: {
    backgroundColor: Colors.timelineComplete,
  },
  content: {
    flex: 1,
    paddingBottom: 24,
  },
  contentWithConnector: {},
  date: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primaryDark,
    marginBottom: 2,
  },
  datePending: {
    color: Colors.textLight,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 3,
  },
  titlePending: {
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  description: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  descriptionPending: {
    color: Colors.textLight,
  },
});
