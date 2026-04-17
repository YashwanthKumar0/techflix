import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  TextInput, ScrollView, Alert
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../utils/constants';
import { isValidPhone } from '../utils/helpers';
import SensorService from '../services/SensorService';

export default function OnboardingScreen({ navigation }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [calibrating, setCalibrating] = useState(false);

  const steps = [
    {
      title: 'Welcome to SilentSignal',
      desc: 'Your silent guardian. We detect falls, crashes, seizures, and emergencies using your phone sensors – and alert your contacts automatically.',
      icon: '🛡️',
    },
    {
      title: 'Important Disclaimer',
      desc: 'SilentSignal is NOT a medical device. It uses AI to detect possible emergencies. Always call emergency services in a real emergency.',
      icon: '⚠️',
    },
    {
      title: 'Your Name',
      desc: 'So alerts sent to your contacts include who needs help.',
      icon: '👤',
      input: true,
    },
    {
      title: 'Emergency Contact',
      desc: 'Who should we alert if an emergency is detected?',
      icon: '📞',
      contactInput: true,
    },
    {
      title: 'Sensor Calibration',
      desc: 'Place your phone on a flat surface and tap Calibrate. This sets baseline readings for accurate detection.',
      icon: '📱',
      calibrate: true,
    },
  ];

  const handleCalibrate = async () => {
    setCalibrating(true);
    await SensorService.calibrate();
    setCalibrating(false);
    Alert.alert('✅ Calibration Complete', 'Your device is now calibrated.');
  };

  const handleFinish = async () => {
    if (!name) return Alert.alert('Enter your name');
    if (!isValidPhone(contactPhone)) return Alert.alert('Enter a valid phone number');

    await AsyncStorage.setItem('userName', name);
    await AsyncStorage.setItem('emergencyContacts', JSON.stringify([
      { name: contactName, phone: contactPhone }
    ]));
    await AsyncStorage.setItem('onboarded', 'true');

    navigation.replace('Home');
  };

  const current = steps[step];

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.icon}>{current.icon}</Text>
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.desc}>{current.desc}</Text>

        {current.input && (
          <TextInput
            style={styles.input}
            placeholder="Your full name"
            placeholderTextColor={COLORS.textMuted}
            value={name}
            onChangeText={setName}
          />
        )}

        {current.contactInput && (
          <>
            <TextInput
              style={styles.input}
              placeholder="Contact name"
              placeholderTextColor={COLORS.textMuted}
              value={contactName}
              onChangeText={setContactName}
            />
            <TextInput
              style={styles.input}
              placeholder="+91XXXXXXXXXX"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="phone-pad"
              value={contactPhone}
              onChangeText={setContactPhone}
            />
          </>
        )}

        {current.calibrate && (
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: COLORS.surfaceLight }]}
            onPress={handleCalibrate}
          >
            <Text style={styles.btnText}>
              {calibrating ? '⏳ Calibrating...' : '📡 Calibrate Sensors'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Progress dots */}
      <View style={styles.dots}>
        {steps.map((_, i) => (
          <View
            key={i}
            style={[styles.dot, i === step && styles.dotActive]}
          />
        ))}
      </View>

      <View style={styles.buttons}>
        {step > 0 && (
          <TouchableOpacity
            style={styles.btnSecondary}
            onPress={() => setStep(step - 1)}
          >
            <Text style={styles.btnSecText}>Back</Text>
          </TouchableOpacity>
        )}

        {step < steps.length - 1 ? (
          <TouchableOpacity
            style={styles.btnPrimary}
            onPress={() => setStep(step + 1)}
          >
            <Text style={styles.btnText}>Next →</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.btnPrimary} onPress={handleFinish}>
            <Text style={styles.btnText}>Start Monitoring</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
  },
  icon: { fontSize: 56, marginBottom: 16 },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 12,
  },
  desc: {
    fontSize: 15,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
  },
  input: {
    width: '100%',
    backgroundColor: COLORS.surfaceLight,
    borderRadius: 10,
    padding: 14,
    color: COLORS.text,
    marginBottom: 12,
    fontSize: 15,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', marginVertical: 20 },
  dot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: COLORS.surfaceLight, margin: 4,
  },
  dotActive: { backgroundColor: COLORS.danger, width: 20 },
  buttons: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  btnPrimary: {
    flex: 1, backgroundColor: COLORS.danger,
    borderRadius: 12, padding: 16, alignItems: 'center',
  },
  btnSecondary: {
    backgroundColor: COLORS.surfaceLight,
    borderRadius: 12, padding: 16, paddingHorizontal: 20, alignItems: 'center',
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  btnSecText: { color: COLORS.textMuted, fontWeight: '600', fontSize: 16 },
  btn: { borderRadius: 12, padding: 14, alignItems: 'center', marginTop: 8, width: '100%' },
});