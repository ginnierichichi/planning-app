import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getStoredApiUrl, getDeviceId } from '../services/storage';
import { setApiUrl, checkHealth } from '../services/api';
import { registerForPushNotifications } from '../services/notifications';

const { width } = Dimensions.get('window');
const BAR_WIDTH = width * 0.62;

interface Props {
  onReady: () => void;
}

export default function LoadingScreen({ onReady }: Props) {
  const spinAnim     = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim     = useRef(new Animated.Value(1)).current;
  const [status, setStatus] = useState('Loading your updates...');

  // Continuous rotation for the location pin
  useEffect(() => {
    Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1800,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  // Initialisation steps — each one advances the progress bar
  useEffect(() => {
    const init = async () => {
      const animateTo = (value: number, ms = 350) =>
        new Promise<void>(resolve =>
          Animated.timing(progressAnim, {
            toValue: value,
            duration: ms,
            useNativeDriver: false,
          }).start(() => resolve())
        );

      const delay = (ms: number) =>
        new Promise<void>(resolve => setTimeout(resolve, ms));

      // Step 1 — restore saved backend URL
      setStatus('Initialising...');
      await animateTo(0.2);
      const saved = await getStoredApiUrl();
      if (saved) setApiUrl(saved);

      // Step 2 — ping backend
      setStatus('Connecting to server...');
      await animateTo(0.45);
      await checkHealth().catch(() => {});

      // Step 3 — push notifications
      setStatus('Setting up notifications...');
      await animateTo(0.72);
      await registerForPushNotifications().catch(() => {});

      // Step 4 — ensure device ID exists
      await getDeviceId();
      setStatus('Ready!');
      await animateTo(1.0, 300);
      await delay(400);

      // Fade out the loading screen then hand off
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 350,
        useNativeDriver: true,
      }).start(() => onReady());
    };

    init();
  }, []);

  const rotateY = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const barWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, BAR_WIDTH],
  });

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>

      {/* ── Logo ── */}
      <View style={styles.logoArea}>
        <Animated.Image
          source={require('../assets/location.png')}
          style={[styles.pin, { transform: [{ perspective: 600 }, { rotateY: rotateY }] }]}
          resizeMode="contain"
        />
        <Image
          source={require('../assets/map-bg.png')}
          style={styles.map}
          resizeMode="contain"
        />
      </View>

      {/* ── Title ── */}
      <Text style={styles.title}>
        Planning{' '}
        <Text style={styles.titleGreen}>Application</Text>
        {'\n'}Tracker
      </Text>

      <View style={styles.divider} />

      <Text style={styles.subtitle}>
        Track planning applications.{'\n'}Stay informed. Get updates.
      </Text>

      {/* ── Progress bar ── */}
      <View style={styles.progressArea}>
        <Text style={styles.statusText}>{status}</Text>
        <View style={[styles.track, { width: BAR_WIDTH }]}>
          <Animated.View style={[styles.fill, { width: barWidth }]} />
        </View>
      </View>

      {/* ── Bottom icon ── */}
      <View style={styles.bottomIcon}>
        <Image
          source={require('../assets/location.png')}
          style={styles.bottomPinImg}
          resizeMode="contain"
        />
      </View>

    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },

  // Logo
  logoArea: {
    alignItems: 'center',
    marginBottom: 28,
    width: 240,
  },
  pin: {
    width: 110,
    height: 130,
    zIndex: 2,
  },
  map: {
    width: 240,
    height: 80,
    marginTop: -28,
    zIndex: 1,
    opacity: 0.85,
  },

  // Title
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1A2B1A',
    textAlign: 'center',
    lineHeight: 36,
    letterSpacing: -0.3,
  },
  titleGreen: {
    color: '#3D6B23',
  },

  divider: {
    width: 48,
    height: 2.5,
    backgroundColor: '#3D6B23',
    borderRadius: 2,
    marginTop: 14,
    marginBottom: 16,
  },

  subtitle: {
    fontSize: 15,
    color: '#888',
    textAlign: 'center',
    lineHeight: 24,
  },

  // Progress
  progressArea: {
    position: 'absolute',
    bottom: 120,
    alignItems: 'center',
    gap: 10,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3D6B23',
    letterSpacing: 0.1,
  },
  track: {
    height: 6,
    backgroundColor: '#D4E6C3',
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: '#3D6B23',
    borderRadius: 3,
  },

  // Bottom icon
  bottomIcon: {
    position: 'absolute',
    bottom: 50,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EAF2E3',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomPinImg: {
    width: 22,
    height: 22,
  },
});
