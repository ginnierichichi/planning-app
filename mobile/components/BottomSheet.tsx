import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  TouchableWithoutFeedback,
  View,
} from 'react-native';

interface Props {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

const DURATION_IN  = 260;
const DURATION_OUT = 200;
const SLIDE_DISTANCE = 600;

export default function BottomSheet({ visible, onClose, children }: Props) {
  // Keep the Modal mounted during the exit animation
  const [rendered, setRendered] = useState(visible);
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const translateY     = useRef(new Animated.Value(SLIDE_DISTANCE)).current;

  useEffect(() => {
    if (visible) {
      setRendered(true);
      // Overlay fades in, sheet springs up — independently
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: DURATION_IN,
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          tension: 70,
          friction: 12,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      // Reverse: overlay fades out, sheet slides down, then unmount
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: DURATION_OUT,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: SLIDE_DISTANCE,
          duration: DURATION_OUT,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setRendered(false);
        // Reset so next open starts fresh
        overlayOpacity.setValue(0);
        translateY.setValue(SLIDE_DISTANCE);
      });
    }
  }, [visible]);

  if (!rendered) return null;

  return (
    <Modal visible={rendered} animationType="none" transparent statusBarTranslucent>
      {/* Overlay — absoluteFill, only fades (never moves) */}
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View
          style={[StyleSheet.absoluteFill, styles.overlay, { opacity: overlayOpacity }]}
        />
      </TouchableWithoutFeedback>

      {/* Sheet — slides up independently, rendered after overlay so it sits on top */}
      <KeyboardAvoidingView
        style={styles.sheetWrapper}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        pointerEvents="box-none"
      >
        <Animated.View style={{ transform: [{ translateY }] }}>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheetWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
  },
});
