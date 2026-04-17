import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView,
} from 'react-native';
import SensorService from '../services/SensorService';
import DetectionEngine from '../services/DetectionEngine';
import AudioDetectionService from '../services/AudioDetectionService';
import AlertService from '../services/AlertService';
import LocationService from '../services/LocationService';
import { calcMagnitude } from '../utils/helpers';
import { COLORS, DETECTION } from '../utils/constants';

export default function MonitoringScreen({ navigation }) {
  const [accel, setAccel] = useState({ x: 0, y: 0, z: 0 });
  const [gyro, setGyro] = useState({ x: 0, y: 0, z: 0 });
  const [magnitude, setMagnitude] = useState(1.0);
  const [lastEvent, setLastEvent] = useState(null);
  const [phase, setPhase] = useState('idle');

  const navigatingRef = useRef(false);
  const mountedRef = useRef(true);

  const handleEmergency = useCallback(
    (emergency) => {
      if (!mountedRef.current) return;
      if (navigatingRef.current) return;
      navigatingRef.current = true;

      console.log('[MonitoringScreen] Emergency received:', emergency.type);
      setLastEvent(emergency);
      AlertService.showLocalNotification(emergency.type);
      AlertService.vibrateUrgent();
      navigation.navigate('Emergency', { emergency });

      setTimeout(() => {
        navigatingRef.current = false;
      }, DETECTION.ALERT_COOLDOWN_MS);
    },
    [navigation]
  );

  useEffect(() => {
    mountedRef.current = true;

    // ── Start location watching so coords are fresh when alert fires ──
    LocationService.startWatching();

    DetectionEngine.setEmergencyCallback(handleEmergency);
    DetectionEngine.enable();

    AudioDetectionService.setDistressCallback((data) => {
      handleEmergency({ type: 'voice', data, timestamp: Date.now() });
    });
    AudioDetectionService.start();

    SensorService.start(({ accel: a, gyro: g }) => {
      if (!mountedRef.current) return;
      setAccel(a);
      setGyro(g);
      setMagnitude(calcMagnitude(a.x, a.y, a.z));
      setPhase(DetectionEngine.fallPhase || 'idle');
      DetectionEngine.process({ accel: a, gyro: g });
    });

    return () => {
      mountedRef.current = false;
      SensorService.stop();
      AudioDetectionService.stop();
      DetectionEngine.disable();
      // ── Stop location watching when monitoring stops ──
      LocationService.stopWatching();
    };
  }, [handleEmergency]);

  const barColor =
    magnitude > DETECTION.CRASH_THRESHOLD ? COLORS.danger :
    magnitude > DETECTION.IMPACT_THRESHOLD ? COLORS.warning : COLORS.safe;

  const magBarWidth = `${Math.min((magnitude / 5) * 100, 100)}%`;

  const phaseColors = {
    idle: COLORS.textMuted,
    freeFall: '#00BFFF',
    waitingImpact: COLORS.warning,
  };
  const phaseLabels = {
    idle: '● Monitoring',
    freeFall: '↓ Free Fall Detected!',
    waitingImpact: '💥 Waiting for Impact...',
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Stop</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Live Monitoring</Text>
        <View style={styles.liveBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>LIVE</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Acceleration Magnitude</Text>
        <Text style={[styles.magValue, { color: barColor }]}>
          {magnitude.toFixed(3)} g
        </Text>
        <View style={styles.barBg}>
          <View style={[styles.barFill, { width: magBarWidth, backgroundColor: barColor }]} />
        </View>
        <View style={styles.thresholdRow}>
          <Text style={styles.thresholdLabel}>Free Fall &lt;{DETECTION.FREE_FALL_THRESHOLD}g</Text>
          <Text style={styles.thresholdLabel}>Impact &gt;{DETECTION.IMPACT_THRESHOLD}g</Text>
          <Text style={styles.thresholdLabel}>Crash &gt;{DETECTION.CRASH_THRESHOLD}g</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Fall Detection Phase</Text>
        <Text style={[styles.phaseText, { color: phaseColors[phase] || COLORS.textMuted }]}>
          {phaseLabels[phase] || '● Monitoring'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Raw Sensor Axes (g-force)</Text>
        {[
          { label: 'Accel X', value: accel.x, color: '#FF6B6B' },
          { label: 'Accel Y', value: accel.y, color: '#4ECDC4' },
          { label: 'Accel Z', value: accel.z, color: '#45B7D1' },
          { label: 'Gyro X', value: gyro.x, color: '#F7DC6F' },
          { label: 'Gyro Y', value: gyro.y, color: '#BB8FCE' },
          { label: 'Gyro Z', value: gyro.z, color: '#82E0AA' },
        ].map((ax) => (
          <View key={ax.label} style={styles.axisRow}>
            <Text style={styles.axisLabel}>{ax.label}</Text>
            <View style={styles.axisBarBg}>
              <View
                style={[
                  styles.axisBar,
                  {
                    width: `${Math.min(Math.abs(ax.value) / 4 * 100, 100)}%`,
                    backgroundColor: ax.color,
                  },
                ]}
              />
            </View>
            <Text style={[styles.axisValue, { color: ax.color }]}>
              {ax.value.toFixed(3)}
            </Text>
          </View>
        ))}
      </View>

      {lastEvent && (
        <View style={[styles.card, { borderColor: COLORS.danger, borderWidth: 1 }]}>
          <Text style={styles.cardTitle}>⚡ Last Detected Event</Text>
          <Text style={styles.eventType}>{lastEvent.type.toUpperCase()}</Text>
          <Text style={styles.eventTime}>
            {new Date(lastEvent.timestamp).toLocaleTimeString()}
          </Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>🧪 Test Triggers (Demo)</Text>
        {[
          { type: 'fall',       label: '🏃 Simulate Fall' },
          { type: 'crash',      label: '💥 Simulate Crash' },
          { type: 'seizure',    label: '🌀 Simulate Seizure' },
          { type: 'voice',      label: '🔊 Simulate Voice Alert' },
          { type: 'inactivity', label: '😴 Simulate Inactivity' },
        ].map((item) => (
          <TouchableOpacity
            key={item.type}
            style={styles.testBtn}
            onPress={() =>
              handleEmergency({ type: item.type, data: { test: true }, timestamp: Date.now() })
            }
          >
            <Text style={styles.testBtnText}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 50 },
  header: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginTop: 48, marginBottom: 20,
  },
  back: { color: COLORS.danger, fontSize: 15, fontWeight: '600' },
  title: { color: COLORS.text, fontSize: 17, fontWeight: '700' },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.safe },
  liveText: { color: COLORS.safe, fontSize: 12, fontWeight: '700' },
  card: {
    backgroundColor: COLORS.surface, borderRadius: 14,
    padding: 16, marginBottom: 14,
  },
  cardTitle: {
    color: COLORS.textMuted, fontSize: 11, fontWeight: '700',
    letterSpacing: 1, textTransform: 'uppercase', marginBottom: 12,
  },
  magValue: { fontSize: 42, fontWeight: '900', textAlign: 'center', marginBottom: 10 },
  barBg: { height: 12, backgroundColor: COLORS.surfaceLight, borderRadius: 6, overflow: 'hidden' },
  barFill: { height: 12, borderRadius: 6 },
  thresholdRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  thresholdLabel: { color: COLORS.textMuted, fontSize: 9 },
  phaseText: { fontSize: 18, fontWeight: '700', textAlign: 'center', paddingVertical: 8 },
  axisRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  axisLabel: { color: COLORS.textMuted, width: 58, fontSize: 11 },
  axisBarBg: {
    flex: 1, backgroundColor: COLORS.surfaceLight,
    borderRadius: 3, height: 6, marginHorizontal: 8,
  },
  axisBar: { height: 6, borderRadius: 3 },
  axisValue: { width: 52, textAlign: 'right', fontSize: 11 },
  eventType: { color: COLORS.danger, fontSize: 22, fontWeight: '800' },
  eventTime: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  testBtn: {
    backgroundColor: COLORS.surfaceLight, borderRadius: 10,
    padding: 12, marginBottom: 8, alignItems: 'center',
  },
  testBtnText: { color: COLORS.text, fontWeight: '600', fontSize: 14 },
});