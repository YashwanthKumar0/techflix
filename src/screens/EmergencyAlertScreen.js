import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Vibration, Animated, SafeAreaView,
} from 'react-native';
import AlertService from '../services/AlertService';
import { COLORS, DETECTION } from '../utils/constants';

const TYPE_INFO = {
  fall:       { icon: '🏃', label: 'Possible Fall Detected',         color: '#FF4444' },
  crash:      { icon: '💥', label: 'Possible Crash Detected',        color: '#FF6600' },
  seizure:    { icon: '🌀', label: 'Possible Seizure Detected',      color: '#FF4444' },
  inactivity: { icon: '😴', label: 'Are You Still There?',           color: '#FF8C00' },
  voice:      { icon: '🔊', label: 'Distress Sound Detected',        color: '#FF4444' },
};

export default function EmergencyAlertScreen({ navigation, route }) {
  const emergency = route.params?.emergency ?? { type: 'fall', data: {} };
  const info = TYPE_INFO[emergency.type] ?? TYPE_INFO.fall;

  const [seconds, setSeconds] = useState(DETECTION.CONFIRMATION_SECONDS);
  const [alertSent, setAlertSent] = useState(false);
  const [cancelled, setCancelled] = useState(false);

  const timerRef = useRef(null);
  const sentRef = useRef(false);    // prevent double-send
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const circleScale = useRef(new Animated.Value(0.8)).current;

  // Kick off pulse animation
  useEffect(() => {
    Animated.parallel([
      Animated.spring(circleScale, { toValue: 1, friction: 4, useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      ),
    ]).start();
  }, []);

  // Vibrate on mount
  useEffect(() => {
    Vibration.vibrate([0, 500, 150, 500, 150, 800, 150, 500]);
    return () => Vibration.cancel();
  }, []);

  // Countdown timer
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current);
          _sendAlert();
          return 0;
        }
        return s - 1;
      });
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, []);

  const _sendAlert = async () => {
    if (sentRef.current) return;
    sentRef.current = true;
    setAlertSent(true);
    Vibration.cancel();
    await AlertService.sendSMSAlerts(emergency.type);
  };

  const handleImOkay = () => {
    clearInterval(timerRef.current);
    Vibration.cancel();
    setCancelled(true);
    setTimeout(() => navigation.goBack(), 1500);
  };

  const handleSendNow = async () => {
    clearInterval(timerRef.current);
    setSeconds(0);
    await _sendAlert();
  };

  // Countdown color urgency
  const countdownColor =
    seconds <= 5  ? '#FF0000' :
    seconds <= 15 ? COLORS.danger :
    seconds <= 25 ? COLORS.warning : '#FFDD00';

  if (cancelled) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centeredContent}>
          <Text style={styles.cancelIcon}>✅</Text>
          <Text style={styles.cancelTitle}>Alert Cancelled</Text>
          <Text style={styles.cancelSub}>Glad you're okay! Returning to monitoring...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (alertSent) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centeredContent}>
          <Text style={styles.cancelIcon}>🚨</Text>
          <Text style={[styles.cancelTitle, { color: COLORS.danger }]}>Alert Sent!</Text>
          <Text style={styles.cancelSub}>
            Your emergency contacts have been notified via SMS.
          </Text>
          <Text style={styles.cancelSub}>
            Call 112 if you need immediate emergency services.
          </Text>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: COLORS.surfaceLight, marginTop: 32 }]}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.btnText}>← Back to Monitoring</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.centeredContent}>
        {/* Pulsing icon */}
        <Animated.View
          style={[
            styles.iconCircle,
            { borderColor: info.color },
            { transform: [{ scale: Animated.multiply(pulseAnim, circleScale) }] },
          ]}
        >
          <Text style={styles.typeIcon}>{info.icon}</Text>
        </Animated.View>

        <Text style={[styles.alertTitle, { color: info.color }]}>{info.label}</Text>

        <Text style={styles.subText}>
          This is <Text style={{ fontWeight: '800', color: COLORS.text }}>NOT</Text> a confirmed emergency.{'\n'}
          Alert will be sent if you don't respond.
        </Text>

        {/* Countdown */}
        <View style={styles.countdownBox}>
          <Text style={styles.countdownLabel}>Sending alert in</Text>
          <Text style={[styles.countdownNumber, { color: countdownColor }]}>
            {seconds}
          </Text>
          <Text style={styles.countdownUnit}>seconds</Text>
        </View>

        {/* Buttons */}
        <TouchableOpacity style={styles.okayBtn} onPress={handleImOkay}>
          <Text style={styles.okayBtnText}>✅  I'm Okay – Cancel Alert</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.sendNowBtn} onPress={handleSendNow}>
          <Text style={styles.sendNowBtnText}>🚨  Send Alert Right Now</Text>
        </TouchableOpacity>

        <Text style={styles.disclaimer}>
          SilentSignal is not a medical device.{'\n'}
          In real emergencies always call 112 / 911.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070000',
  },
  centeredContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  iconCircle: {
    width: 130, height: 130, borderRadius: 65,
    backgroundColor: '#1A0000',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2.5,
    marginBottom: 24,
  },
  typeIcon: { fontSize: 60 },
  alertTitle: {
    fontSize: 26, fontWeight: '900',
    textAlign: 'center', marginBottom: 14,
    letterSpacing: 0.5,
  },
  subText: {
    fontSize: 15, color: COLORS.textMuted,
    textAlign: 'center', lineHeight: 24,
    marginBottom: 32,
  },
  countdownBox: {
    alignItems: 'center', marginBottom: 36,
    backgroundColor: '#1A0000', borderRadius: 20,
    paddingVertical: 20, paddingHorizontal: 40,
    borderWidth: 1, borderColor: '#3A0000',
  },
  countdownLabel: { color: COLORS.textMuted, fontSize: 13, marginBottom: 4 },
  countdownNumber: { fontSize: 80, fontWeight: '900', lineHeight: 88 },
  countdownUnit: { color: COLORS.textMuted, fontSize: 13, marginTop: 2 },
  okayBtn: {
    backgroundColor: COLORS.safe, borderRadius: 14,
    paddingVertical: 18, paddingHorizontal: 24,
    width: '100%', alignItems: 'center', marginBottom: 12,
  },
  okayBtnText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  sendNowBtn: {
    borderWidth: 1.5, borderColor: COLORS.danger,
    borderRadius: 14, paddingVertical: 15, paddingHorizontal: 24,
    width: '100%', alignItems: 'center', marginBottom: 28,
  },
  sendNowBtnText: { color: COLORS.danger, fontSize: 15, fontWeight: '700' },
  disclaimer: {
    color: COLORS.textMuted, fontSize: 11,
    textAlign: 'center', lineHeight: 18,
  },
  cancelIcon: { fontSize: 72, marginBottom: 20 },
  cancelTitle: { fontSize: 28, fontWeight: '800', color: COLORS.safe, marginBottom: 12 },
  cancelSub: {
    color: COLORS.textMuted, fontSize: 15,
    textAlign: 'center', lineHeight: 22, marginBottom: 8,
  },
  btn: {
    borderRadius: 12, padding: 16,
    alignItems: 'center', paddingHorizontal: 32,
  },
  btnText: { color: COLORS.text, fontWeight: '600', fontSize: 15 },
});