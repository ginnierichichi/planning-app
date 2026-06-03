import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from 'react-native';
import { WebView, WebViewNavigation } from 'react-native-webview';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';
import { addApplication } from '../services/api';

const PORTAL_SEARCH_URL =
  'https://plans.nwleics.gov.uk/public-access/search.do?action=simple&searchType=Application';

// Injected into the page to highlight the auto-detect banner message
const INJECT_JS = `
  (function() {
    var banner = document.createElement('div');
    banner.style.cssText = 'position:fixed;top:0;left:0;right:0;background:#3D6B23;color:#fff;padding:10px 16px;font-size:14px;z-index:99999;text-align:center;font-family:sans-serif;';
    banner.innerText = 'Search for a planning application — we\'ll add it automatically when you open it';
    document.body.prepend(banner);
    document.body.style.paddingTop = '42px';
  })();
  true;
`;

export default function PortalSearchScreen() {
  const router = useRouter();
  const webViewRef = useRef<WebView>(null);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [currentUrl, setCurrentUrl] = useState(PORTAL_SEARCH_URL);

  const handleNavigationChange = async (state: WebViewNavigation) => {
    setCurrentUrl(state.url);

    // Detect when user lands on an application details page
    const keyValMatch = state.url.match(/keyVal=([A-Z0-9]+)/);
    if (keyValMatch && !adding) {
      setAdding(true);
      try {
        const app = await addApplication({ url: state.url });
        Alert.alert(
          'Application Added',
          `${app.reference} is now being tracked.`,
          [{ text: 'View', onPress: () => { router.replace(`/application/${app.id}`); } },
           { text: 'Done', onPress: () => router.back() }]
        );
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Could not add application';
        // If already tracked, just navigate to it
        if (msg.includes('already')) {
          router.back();
        } else {
          Alert.alert('Error', msg);
        }
      } finally {
        setAdding(false);
      }
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="close" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Find Application</Text>
        <TouchableOpacity
          onPress={() => webViewRef.current?.reload()}
          style={styles.backBtn}
        >
          <Ionicons name="refresh" size={20} color={Colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* URL bar */}
      <View style={styles.urlBar}>
        <Ionicons name="lock-closed" size={12} color={Colors.success} />
        <Text style={styles.urlText} numberOfLines={1}>
          {currentUrl.replace('https://', '')}
        </Text>
      </View>

      {/* Adding overlay */}
      {adding && (
        <View style={styles.addingOverlay}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.addingText}>Adding application...</Text>
        </View>
      )}

      {/* WebView */}
      <WebView
        ref={webViewRef}
        source={{ uri: PORTAL_SEARCH_URL }}
        onNavigationStateChange={handleNavigationChange}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        injectedJavaScript={INJECT_JS}
        javaScriptEnabled
        style={styles.webView}
      />

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.card },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  urlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.background,
    marginHorizontal: 12,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  urlText: {
    flex: 1,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  webView: { flex: 1 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    zIndex: 10,
  },
  addingText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
  },
});
