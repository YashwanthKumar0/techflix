import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AudioDetectionService from '../services/AudioDetectionService';
import { COLORS } from '../utils/constants';

const MAX_CONTACTS = 5;

const SectionHeader = ({ icon, title, subtitle }) => (
  <View style={{ marginBottom: 16, marginTop: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
      <Text style={{ fontSize: 18 }}>{icon}</Text>
      <Text style={{ fontSize: 16, fontWeight: '700', color: COLORS.text, letterSpacing: 0.3 }}>
        {title}
      </Text>
    </View>
    {subtitle ? (
      <Text style={{ fontSize: 12, color: COLORS.textMuted, lineHeight: 18, marginLeft: 26 }}>
        {subtitle}
      </Text>
    ) : null}
  </View>
);

const Divider = () => (
  <View style={{ height: 1, backgroundColor: '#222', marginVertical: 24 }} />
);

export default function SettingsScreen({ navigation }) {
  // ── Keywords state ──
  const [keywords, setKeywords] = useState(['help', 'emergency', 'save me']);
  const [newKeyword, setNewKeyword] = useState('');

  // ── Contacts state ──
  const [contacts, setContacts] = useState([
    { name: '', phone: '' },
  ]);

  // ── Load saved data ──
  useEffect(() => {
    // Load keywords
    AudioDetectionService.loadKeywords?.().then(() => {
      if (AudioDetectionService.keywords?.length > 0) {
        setKeywords(AudioDetectionService.keywords);
      }
    }).catch(() => {});

    // Load contacts
    AsyncStorage.getItem('emergencyContacts').then((raw) => {
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setContacts(parsed);
        }
      }
    }).catch(() => {});
  }, []);

  // ── Keyword handlers ──
  const addKeyword = () => {
    const kw = newKeyword.trim().toLowerCase();
    if (!kw) return;
    if (keywords.includes(kw)) {
      Alert.alert('Already added', `"${kw}" is already in your list.`);
      return;
    }
    setKeywords([...keywords, kw]);
    setNewKeyword('');
  };

  const removeKeyword = (index) => {
    setKeywords(keywords.filter((_, i) => i !== index));
  };

  const saveKeywords = async () => {
    await AudioDetectionService.saveKeywords?.(keywords);
    Alert.alert('✅ Keywords Saved', 'Your distress keywords have been updated.');
  };

  // ── Contact handlers ──
  const updateContact = (index, field, value) => {
    const updated = [...contacts];
    updated[index] = { ...updated[index], [field]: value };
    setContacts(updated);
  };

  const addContact = () => {
    if (contacts.length >= MAX_CONTACTS) {
      Alert.alert('Limit reached', `You can add up to ${MAX_CONTACTS} emergency contacts.`);
      return;
    }
    setContacts([...contacts, { name: '', phone: '' }]);
  };

  const removeContact = (index) => {
    if (contacts.length === 1) {
      Alert.alert('Cannot remove', 'You need at least one emergency contact.');
      return;
    }
    setContacts(contacts.filter((_, i) => i !== index));
  };

  const saveContacts = async () => {
    // Validate
    for (let i = 0; i < contacts.length; i++) {
      const c = contacts[i];
      if (!c.name.trim()) {
        Alert.alert('Missing name', `Please enter a name for contact ${i + 1}.`);
        return;
      }
      const phone = c.phone.replace(/\s/g, '');
      if (!/^\+?[0-9]{7,15}$/.test(phone)) {
        Alert.alert('Invalid number', `Enter a valid phone number for "${c.name}".`);
        return;
      }
    }
    await AsyncStorage.setItem('emergencyContacts', JSON.stringify(contacts));
    Alert.alert('✅ Contacts Saved', 'Your emergency contacts have been updated.');
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* ── Header ── */}
      <View style={styles.topBar}>
        {navigation ? (
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
        ) : <View />}
        <Text style={styles.topTitle}>Settings</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >

        {/* ══════════════════════════════════════
            SECTION 1 — EMERGENCY CONTACTS
        ══════════════════════════════════════ */}
        <View style={styles.section}>
          <SectionHeader
            icon="📞"
            title="Emergency Contacts"
            subtitle={`Add up to ${MAX_CONTACTS} people to notify when an emergency is detected.`}
          />

          {/* Contact slots */}
          {contacts.map((contact, i) => (
            <View key={i} style={styles.contactCard}>
              {/* Card header row */}
              <View style={styles.contactCardHeader}>
                <View style={styles.contactBadge}>
                  <Text style={styles.contactBadgeText}>{i + 1}</Text>
                </View>
                <Text style={styles.contactCardLabel}>Contact {i + 1}</Text>
                <TouchableOpacity
                  onPress={() => removeContact(i)}
                  style={styles.removeBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Text style={styles.removeBtnText}>✕ Remove</Text>
                </TouchableOpacity>
              </View>

              {/* Name input */}
              <View style={styles.inputWrapper}>
                <Text style={styles.inputLabel}>Full Name</Text>
                <View style={styles.inputRow}>
                  <Text style={styles.inputIcon}>👤</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Ravi Kumar"
                    placeholderTextColor={COLORS.textMuted}
                    value={contact.name}
                    onChangeText={(v) => updateContact(i, 'name', v)}
                    autoCapitalize="words"
                  />
                </View>
              </View>

              {/* Phone input */}
              <View style={styles.inputWrapper}>
                <Text style={styles.inputLabel}>Phone Number</Text>
                <View style={styles.inputRow}>
                  <Text style={styles.inputIcon}>📱</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="+91 98765 43210"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="phone-pad"
                    value={contact.phone}
                    onChangeText={(v) => updateContact(i, 'phone', v)}
                  />
                </View>
              </View>
            </View>
          ))}

          {/* Add contact button */}
          {contacts.length < MAX_CONTACTS && (
            <TouchableOpacity style={styles.addContactBtn} onPress={addContact}>
              <Text style={styles.addContactIcon}>＋</Text>
              <Text style={styles.addContactText}>
                Add Contact ({contacts.length}/{MAX_CONTACTS})
              </Text>
            </TouchableOpacity>
          )}

          {/* Slot dots indicator */}
          <View style={styles.slotDots}>
            {Array.from({ length: MAX_CONTACTS }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.slotDot,
                  i < contacts.length ? styles.slotDotFilled : styles.slotDotEmpty,
                ]}
              />
            ))}
            <Text style={styles.slotLabel}>
              {contacts.length} of {MAX_CONTACTS} slots used
            </Text>
          </View>

          {/* Save contacts */}
          <TouchableOpacity style={styles.saveBtn} onPress={saveContacts}>
            <Text style={styles.saveBtnText}>💾  Save Contacts</Text>
          </TouchableOpacity>
        </View>

        <Divider />

        {/* ══════════════════════════════════════
            SECTION 2 — VOICE KEYWORDS
        ══════════════════════════════════════ */}
        <View style={styles.section}>
          <SectionHeader
            icon="🎙️"
            title="Voice Distress Keywords"
            subtitle="Say any of these words aloud to automatically trigger an emergency alert."
          />

          {/* Keyword pills */}
          <View style={styles.keywordPillsRow}>
            {keywords.map((kw, i) => (
              <View key={i} style={styles.keywordPill}>
                <Text style={styles.keywordPillText}>🔑 {kw}</Text>
                <TouchableOpacity
                  onPress={() => removeKeyword(i)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.keywordPillRemove}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>

          {/* Add keyword row */}
          <View style={styles.addKeywordRow}>
            <TextInput
              style={styles.keywordInput}
              placeholder='Add keyword (e.g. "help me")'
              placeholderTextColor={COLORS.textMuted}
              value={newKeyword}
              onChangeText={setNewKeyword}
              onSubmitEditing={addKeyword}
              returnKeyType="done"
              autoCapitalize="none"
            />
            <TouchableOpacity style={styles.keywordAddBtn} onPress={addKeyword}>
              <Text style={styles.keywordAddBtnText}>＋</Text>
            </TouchableOpacity>
          </View>

          {/* Save keywords */}
          <TouchableOpacity style={styles.saveBtn} onPress={saveKeywords}>
            <Text style={styles.saveBtnText}>💾  Save Keywords</Text>
          </TouchableOpacity>
        </View>

        <Divider />

        {/* ══════════════════════════════════════
            SECTION 3 — LEGAL DISCLAIMER
        ══════════════════════════════════════ */}
        <View style={styles.disclaimerBox}>
          <Text style={styles.disclaimerIcon}>⚠️</Text>
          <Text style={styles.disclaimerText}>
            SilentSignal is{' '}
            <Text style={{ color: COLORS.danger, fontWeight: '700' }}>not a certified medical device</Text>.
            {' '}Always call{' '}
            <Text style={{ color: COLORS.text, fontWeight: '700' }}>112 / 911</Text>
            {' '}in real emergencies.
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────

const styles = {
  // Top bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 56 : 48,
    paddingBottom: 16,
    paddingHorizontal: 20,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: '#1E1E1E',
  },
  backBtn: { width: 60 },
  backText: { color: COLORS.danger, fontSize: 15, fontWeight: '600' },
  topTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },

  scrollContent: { padding: 20, paddingBottom: 60 },

  section: { marginBottom: 4 },

  // Contact card
  contactCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  contactCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  contactBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  contactBadgeText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  contactCardLabel: {
    flex: 1,
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 14,
  },
  removeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#2A1A1A',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4A2020',
  },
  removeBtnText: { color: COLORS.danger, fontSize: 11, fontWeight: '600' },

  // Input inside contact card
  inputWrapper: { marginBottom: 10 },
  inputLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 6,
    marginLeft: 2,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2E2E2E',
    paddingHorizontal: 12,
  },
  inputIcon: { fontSize: 15, marginRight: 8 },
  input: {
    flex: 1,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 15,
  },

  // Add contact button
  addContactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: COLORS.danger,
    borderStyle: 'dashed',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  addContactIcon: { color: COLORS.danger, fontSize: 20, fontWeight: '700' },
  addContactText: { color: COLORS.danger, fontWeight: '600', fontSize: 14 },

  // Slot dots
  slotDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
    justifyContent: 'center',
  },
  slotDot: { width: 10, height: 10, borderRadius: 5 },
  slotDotFilled: { backgroundColor: COLORS.danger },
  slotDotEmpty: { backgroundColor: '#2A2A2A' },
  slotLabel: { color: COLORS.textMuted, fontSize: 11, marginLeft: 6 },

  // Save button (shared)
  saveBtn: {
    backgroundColor: COLORS.danger,
    borderRadius: 13,
    paddingVertical: 15,
    alignItems: 'center',
  },
  saveBtnText: { color: '#fff', fontWeight: '800', fontSize: 15, letterSpacing: 0.3 },

  // Keywords
  keywordPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  keywordPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1010',
    borderWidth: 1,
    borderColor: '#4A2020',
    borderRadius: 20,
    paddingVertical: 7,
    paddingHorizontal: 12,
    gap: 8,
  },
  keywordPillText: { color: COLORS.text, fontSize: 13 },
  keywordPillRemove: { color: COLORS.danger, fontSize: 13, fontWeight: '700' },

  addKeywordRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  keywordInput: {
    flex: 1,
    backgroundColor: '#111',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2E2E2E',
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14,
  },
  keywordAddBtn: {
    backgroundColor: COLORS.danger,
    borderRadius: 12,
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keywordAddBtnText: { color: '#fff', fontSize: 22, fontWeight: '700' },

  // Disclaimer
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#120A00',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2A1A00',
    gap: 10,
  },
  disclaimerIcon: { fontSize: 18 },
  disclaimerText: {
    flex: 1,
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
};