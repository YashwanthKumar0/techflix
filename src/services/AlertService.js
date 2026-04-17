import * as Notifications from 'expo-notifications';
import * as Haptics from 'expo-haptics';
import { Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import LocationService from './LocationService';



class AlertService {
  constructor() {
    this.contacts = [];
  }

  async loadContacts() {
    try {
      const raw = await AsyncStorage.getItem('emergencyContacts');
      this.contacts = raw ? JSON.parse(raw) : [];
      console.log('[Alert] Loaded contacts:', JSON.stringify(this.contacts)); // ← debug log
    } catch (e) {
      this.contacts = [];
    }
  }

  async showLocalNotification(emergencyType) {
    const labels = {
      fall:       '🏃 Possible Fall Detected',
      crash:      '💥 Possible Crash Detected',
      seizure:    '🌀 Possible Seizure Detected',
      inactivity: '😴 Are You Okay?',
      voice:      '🔊 Distress Sound Detected',
    };
    await Notifications.scheduleNotificationAsync({
      content: {
        title: labels[emergencyType] || '⚠️ Emergency Detected',
        body: 'Tap to open SilentSignal and confirm you are okay.',
        sound: true,
        priority: Notifications.AndroidNotificationPriority.MAX,
      },
      trigger: null,
    });
  }

  vibrateUrgent() {
    Vibration.vibrate([0, 400, 100, 400, 100, 400, 100, 800]);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }

  _normalizePhone(phone) {
    let cleaned = phone.replace(/[\s\-().]/g, '');

    if (cleaned.startsWith('+')) return cleaned;
    if (cleaned.startsWith('91') && cleaned.length === 12) return '+' + cleaned;
    if (cleaned.length === 10) return '+91' + cleaned;

    return cleaned;
  }

  async sendSMSAlerts(emergencyType) {
    await this.loadContacts();

    let userName = 'User';
    try {
      const n = await AsyncStorage.getItem('userName');
      if (n) userName = n;
    } catch (e) {}

    if (this.contacts.length === 0) {
      console.warn('[Alert] No emergency contacts saved!');
      return { success: false, reason: 'no_contacts' };
    }

    // Normalize all numbers to +91XXXXXXXXXX before sending
    const phoneNumbers = this.contacts
      .filter((c) => c.phone)
      .map((c) => {
        const normalized = this._normalizePhone(c.phone);
        console.log('[Alert] Sending to normalized number:', normalized); // ← debug log
        return normalized;
      });

    if (phoneNumbers.length === 0) {
      return { success: false, reason: 'no_valid_phones' };
    }

    const fullMessage = await LocationService.buildAlertMessage(userName, emergencyType);
const message = fullMessage.length > 160 ? fullMessage.substring(0, 157) + '...' : fullMessage;
console.log('[Alert] Message length:', message.length);
console.log('[Alert] Message to send:', message);

    // Send to all contacts in parallel
    const results = await Promise.allSettled(
      phoneNumbers.map((to) => this._sendViaTwilio(to, message))
    );

    const anySuccess = results.some(
      (r) => r.status === 'fulfilled' && r.value === true
    );

    results.forEach((r, i) => {
      if (r.status === 'fulfilled') {
        console.log(`[Alert] SMS sent to ${phoneNumbers[i]}`);
      } else {
        console.error(`[Alert] Failed to send to ${phoneNumbers[i]}:`, r.reason);
      }
    });

    return { success: anySuccess, results };
  }

  async _sendViaTwilio(to, body) {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        To:   to,
        From: TWILIO_FROM_NUMBER,
        Body: body,
      }).toString(),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(`Twilio error ${err.code}: ${err.message}`);
    }

    return true;
  }
}

export default new AlertService();