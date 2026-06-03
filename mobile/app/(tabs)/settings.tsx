import React, { useState, useEffect } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,

  Alert,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { getStoredApiUrl, setStoredApiUrl } from '../../services/storage';
import { setApiUrl, getApiUrl, checkHealth, triggerPoll } from '../../services/api';
import { registerForPushNotifications } from '../../services/notifications';

export default function SettingsScreen() {
  const [apiUrl, setApiUrlState] = useState('');
  const [savedUrl, setSavedUrl] = useState('');
  const [healthStatus, setHealthStatus] = useState<'checking' | 'ok' | 'error' | 'idle'>('idle');
  const [polling, setPolling] = useState(false);

  useEffect(() => {
    getStoredApiUrl().then((url) => {
      const current = url || getApiUrl();
      setApiUrlState(current);
      setSavedUrl(current);
    });
  }, []);

  const handleSaveUrl = async () => {
    const trimmed = apiUrl.trim().replace(/\/$/, '');
    if (!trimmed) return;
    setApiUrl(trimmed);
    await setStoredApiUrl(trimmed);
    setSavedUrl(trimmed);
    Alert.alert('Saved', 'Backend URL updated');
    checkBackendHealth(trimmed);
  };

  const checkBackendHealth = async (url?: string) => {
    setHealthStatus('checking');
    if (url) setApiUrl(url);
    const ok = await checkHealth();
    setHealthStatus(ok ? 'ok' : 'error');
  };

  const handleRegisterNotifications = async () => {
    const token = await registerForPushNotifications();
    if (token) {
      Alert.alert('Success', 'Push notifications registered!\n\nToken: ' + token.slice(0, 40) + '...');
    } else {
      Alert.alert('Failed', 'Could not register for push notifications. Make sure you\'re on a real device and have granted permission.');
    }
  };

  const handleManualPoll = async () => {
    setPolling(true);
    try {
      await triggerPoll();
      Alert.alert('Poll Triggered', 'Backend will check all applications now');
    } catch {
      Alert.alert('Error', 'Could not reach backend. Check your backend URL in settings.');
    } finally {
      setPolling(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Backend connection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Backend Connection</Text>
          <Text style={styles.sectionDesc}>
            Enter the URL of your running Node.js backend server. Use your local IP when testing on the same network.
          </Text>

          <Text style={styles.label}>Backend URL</Text>
          <TextInput
            style={styles.input}
            value={apiUrl}
            onChangeText={setApiUrlState}
            placeholder="http://192.168.1.x:3001"
            placeholderTextColor={Colors.textLight}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />

          <View style={styles.row}>
            <TouchableOpacity
              style={[styles.btn, styles.btnOutline, { flex: 1 }]}
              onPress={() => checkBackendHealth()}
            >
              {healthStatus === 'checking' ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <>
                  <Ionicons
                    name={
                      healthStatus === 'ok' ? 'checkmark-circle' :
                      healthStatus === 'error' ? 'alert-circle' :
                      'pulse'
                    }
                    size={16}
                    color={
                      healthStatus === 'ok' ? Colors.success :
                      healthStatus === 'error' ? Colors.error :
                      Colors.primary
                    }
                  />
                  <Text style={[
                    styles.btnOutlineText,
                    healthStatus === 'ok' && { color: Colors.success },
                    healthStatus === 'error' && { color: Colors.error },
                  ]}>
                    {healthStatus === 'ok' ? 'Connected' :
                     healthStatus === 'error' ? 'Cannot connect' :
                     'Test Connection'}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btn, styles.btnPrimary, { flex: 1 }]}
              onPress={handleSaveUrl}
            >
              <Text style={styles.btnPrimaryText}>Save URL</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Notifications */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Push Notifications</Text>
          <Text style={styles.sectionDesc}>
            Register this device to receive push notifications when your applications change.
          </Text>
          <TouchableOpacity style={[styles.btn, styles.btnPrimary]} onPress={handleRegisterNotifications}>
            <Ionicons name="notifications" size={16} color="#fff" />
            <Text style={styles.btnPrimaryText}>Register for Notifications</Text>
          </TouchableOpacity>
        </View>

        {/* Manual poll */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Manual Refresh</Text>
          <Text style={styles.sectionDesc}>
            Force the backend to immediately check all tracked applications for updates.
          </Text>
          <TouchableOpacity
            style={[styles.btn, styles.btnOutline, polling && styles.btnDisabled]}
            onPress={handleManualPoll}
            disabled={polling}
          >
            {polling ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <>
                <Ionicons name="refresh" size={16} color={Colors.primary} />
                <Text style={styles.btnOutlineText}>Check All Applications Now</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* About */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <View style={styles.aboutCard}>
            <Text style={styles.aboutText}>Planning Tracker v1.0</Text>
            <Text style={styles.aboutSubtext}>
              Tracks NW Leicestershire planning applications and sends notifications when the status, documents, or timeline changes.
            </Text>
            <Text style={styles.aboutSubtext}>
              Data sourced from NW Leicestershire District Council planning portal.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.text,
  },
  scroll: {
    padding: 16,
    paddingBottom: 60,
  },
  section: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 6,
  },
  sectionDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: Colors.text,
    backgroundColor: Colors.background,
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  btnPrimary: {
    backgroundColor: Colors.primary,
  },
  btnPrimaryText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  btnOutline: {
    borderWidth: 1.5,
    borderColor: Colors.primary,
    backgroundColor: 'transparent',
  },
  btnOutlineText: {
    color: Colors.primary,
    fontWeight: '600',
    fontSize: 14,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  aboutCard: {
    gap: 8,
  },
  aboutText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  aboutSubtext: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
});
