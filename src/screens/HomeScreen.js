import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, Animated,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../utils/constants';

export default function HomeScreen({ navigation }) {
  const [userName, setUserName] = useState('');
  const [isMonitoring, setIsMonitoring] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const loopRef = useRef(null);

  useEffect(() => {
    AsyncStorage.getItem('userName').then((n) => setUserName(n || 'User'));
  }, []);

  useEffect(() => {
    if (isMonitoring) {
      loopRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.2, duration: 900, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
        ])
      );
      loopRef.current.start();
    } else {
      loopRef.current?.stop();
      pulseAnim.setValue(1);
    }
  }, [isMonitoring]);

  const handleToggle = () => {
    if (!isMonitoring) {
      setIsMonitoring(true);
      navigation.navigate('Monitoring');
    } else {
      setIsMonitoring(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello, {userName} 👋</Text>
          <Text style={styles.sub}>Your silent guardian is ready.</Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
          <Text style={{ fontSize: 26 }}>⚙️</Text>
        </TouchableOpacity>
      </View>

      {/* Status ring */}
      <View style={styles.statusCenter}>
        <Animated.View
          style={[
            styles.statusRingOuter,
            {
              borderColor: isMonitoring ? COLORS.safe : COLORS.surfaceLight,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          <View style={[styles.statusRingInner, { backgroundColor: isMonitoring ? '#0A2A0A' : COLORS.surface }]}>
            <Text style={styles.statusIcon}>{isMonitoring ? '🛡️' : '⏸️'}</Text>
            <Text style={[styles.statusLabel, { color: isMonitoring ? COLORS.safe : COLORS.textMuted }]}>
              {isMonitoring ? 'ACTIVE' : 'INACTIVE'}
            </Text>
          </View>
        </Animated.View>
      </View>

      {/* Toggle button */}
      <TouchableOpacity
        style={[styles.mainBtn, { backgroundColor: isMonitoring ? '#1A2A1A' : COLORS.danger }]}
        onPress={handleToggle}
      >
        <Text style={styles.mainBtnText}>
          {isMonitoring ? '⏹  Stop Monitoring' : '▶  Start Monitoring'}
        </Text>
      </TouchableOpacity>

      {/* Feature chips */}
      <View style={styles.chipGrid}>
        {[
          '🏃 Fall', '💥 Crash', '🌀 Seizure',
          '🔊 Voice', '📍 Location', '📲 SMS Alert'
        ].map((f) => (
          <View key={f} style={styles.chip}>
            <Text style={styles.chipText}>{f}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.disclaimer}>
        ⚠️ Not a medical device. Always call 112 in real emergencies.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 22, paddingBottom: 40 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginTop: 52, marginBottom: 28,
  },
  greeting: { fontSize: 22, fontWeight: '700', color: COLORS.text },
  sub: { fontSize: 13, color: COLORS.textMuted, marginTop: 4 },
  statusCenter: { alignItems: 'center', marginBottom: 28 },
  statusRingOuter: {
    width: 160, height: 160, borderRadius: 80,
    borderWidth: 3, alignItems: 'center', justifyContent: 'center',
  },
  statusRingInner: {
    width: 130, height: 130, borderRadius: 65,
    alignItems: 'center', justifyContent: 'center',
  },
  statusIcon: { fontSize: 48 },
  statusLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 2, marginTop: 6 },
  mainBtn: {
    borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 24,
  },
  mainBtnText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 },
  chip: {
    backgroundColor: COLORS.surface, borderRadius: 20,
    paddingVertical: 8, paddingHorizontal: 14,
  },
  chipText: { color: COLORS.textMuted, fontSize: 13 },
  disclaimer: { color: COLORS.textMuted, fontSize: 11, textAlign: 'center' },
});