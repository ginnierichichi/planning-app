import { useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { addNotificationResponseListener } from '../services/notifications';
import LoadingScreen from '../components/LoadingScreen';
import { getStoredApiUrl } from '../services/storage';
import { setApiUrl } from '../services/api';

export default function RootLayout() {
  const router = useRouter();
  const responseListenerRef = useRef<Notifications.Subscription | undefined>(undefined);
  const [appReady, setAppReady] = useState(false);
  const [urlReady, setUrlReady] = useState(false);

  useEffect(() => {
    getStoredApiUrl().then((saved) => {
      if (saved) setApiUrl(saved);
      setUrlReady(true);
    });
  }, []);

  // Notification tap handler — set up once, regardless of loading state
  useEffect(() => {
    responseListenerRef.current = addNotificationResponseListener((response) => {
      const data = response.notification.request.content.data as Record<string, string>;
      if (data?.applicationId) {
        router.push(`/application/${data.applicationId}`);
      }
    });
    return () => {
      responseListenerRef.current?.remove();
    };
  }, []);

  return (
    <SafeAreaProvider>
    <View style={styles.root}>
      {/* Main app — only mount tabs after stored API URL has been applied */}
      {urlReady && <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="application/[id]"
          options={{
            headerShown: true,
            title: 'Application Details',
            headerTintColor: '#3D6B23',
            headerTitleStyle: { color: '#1A1A1A', fontSize: 17 },
            headerBackTitle: '',
          }}
        />
        <Stack.Screen
          name="timeline/[id]"
          options={{
            headerShown: true,
            title: 'Application Timeline',
            headerTintColor: '#3D6B23',
            headerTitleStyle: { color: '#1A1A1A', fontSize: 17 },
            headerBackTitle: '',
          }}
        />
        <Stack.Screen
          name="pinned"
          options={{
            headerShown: true,
            title: 'Pinned Applications',
            headerTintColor: '#3D6B23',
            headerTitleStyle: { color: '#1A1A1A', fontSize: 17 },
            headerBackTitle: '',
          }}
        />
        <Stack.Screen
          name="filters"
          options={{
            headerShown: true,
            title: 'Filters',
            presentation: 'modal',
            headerTintColor: '#3D6B23',
            headerTitleStyle: { color: '#1A1A1A', fontSize: 17 },
          }}
        />
        <Stack.Screen
          name="portal-search"
          options={{
            headerShown: false,
            presentation: 'modal',
          }}
        />
      </Stack>}

      {/* Loading screen sits on top and fades out when init is complete */}
      {!appReady && (
        <LoadingScreen onReady={() => setAppReady(true)} />
      )}
    </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
