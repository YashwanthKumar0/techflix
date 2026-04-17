import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── PUT YOUR GOOGLE CLOUD API KEY HERE ──
const GOOGLE_SPEECH_API_KEY = 'YOUR_GOOGLE_CLOUD_API_KEY';
const GOOGLE_SPEECH_URL = `https://speech.googleapis.com/v1/speech:recognize?key=${GOOGLE_SPEECH_API_KEY}`;

// Default keywords — user can customize in Settings
const DEFAULT_KEYWORDS = ['help', 'emergency', 'call police', 'save me', 'danger'];

class AudioDetectionService {
  constructor() {
    this.running = false;
    this.onDistress = null;
    this.intervalID = null;
    this.permissionGranted = false;
    this.keywords = DEFAULT_KEYWORDS;
    this.consecutiveLoud = 0;
    this.useKeywordDetection = true; // false = loud sound only
  }

  setDistressCallback(fn) {
    this.onDistress = fn;
  }

  // Load user-defined keywords from storage
  async loadKeywords() {
    try {
      const raw = await AsyncStorage.getItem('voiceKeywords');
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.length > 0) this.keywords = saved;
      }
    } catch (e) {}
  }

  async saveKeywords(keywords) {
    this.keywords = keywords;
    await AsyncStorage.setItem('voiceKeywords', JSON.stringify(keywords));
  }

  async requestPermission() {
    const { status } = await Audio.requestPermissionsAsync();
    this.permissionGranted = status === 'granted';
    return this.permissionGranted;
  }

  async start() {
    if (this.running) return;
    if (!this.permissionGranted) {
      const granted = await this.requestPermission();
      if (!granted) return;
    }

    await this.loadKeywords();

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
    });

    this.running = true;
    console.log('[Audio] Starting keyword detection. Keywords:', this.keywords);

    // Check every 3 seconds
    this.intervalID = setInterval(() => this._captureAndAnalyze(), 3000);
  }

  async _captureAndAnalyze() {
    if (!this.running) return;

    let recording = null;
    try {
      recording = new Audio.Recording();
      await recording.prepareToRecordAsync({
        android: {
          extension: '.wav',
          outputFormat: Audio.AndroidOutputFormat.DEFAULT,
          audioEncoder: Audio.AndroidAudioEncoder.DEFAULT,
          sampleRate: 16000,
          numberOfChannels: 1,
          bitRate: 128000,
        },
        ios: {
          extension: '.wav',
          audioQuality: Audio.IOSAudioQuality.MEDIUM,
          sampleRate: 16000,
          numberOfChannels: 1,
          bitRate: 128000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
        isMeteringEnabled: true,
      });

      await recording.startAsync();
      // Record for 2.5 seconds
      await new Promise((r) => setTimeout(r, 2500));

      const status = await recording.getStatusAsync();
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      recording = null;

      // First check: is it loud enough to bother transcribing?
      const db = status.metering;
      if (db === undefined || db === null || db < -35) {
        // Too quiet — ambient noise, skip API call
        if (uri) await FileSystem.deleteAsync(uri, { idempotent: true });
        return;
      }

      console.log(`[Audio] Sound level: ${db?.toFixed(1)} dBFS — sending to Speech API`);

      // Convert to base64 and send to Google Speech API
      if (this.useKeywordDetection && GOOGLE_SPEECH_API_KEY !== 'YOUR_GOOGLE_CLOUD_API_KEY') {
        await this._transcribeAndCheck(uri, db);
      } else {
        // Fallback: loud sound only detection
        if (db > -20) {
          this.consecutiveLoud++;
          if (this.consecutiveLoud >= 2) {
            this.consecutiveLoud = 0;
            console.log('[Audio] LOUD DISTRESS SOUND detected (no keyword check)');
            if (this.onDistress) {
              this.onDistress({ keyword: 'loud_sound', level: db, transcription: null });
            }
          }
        } else {
          this.consecutiveLoud = 0;
        }
        if (uri) await FileSystem.deleteAsync(uri, { idempotent: true });
      }

    } catch (e) {
      console.warn('[Audio] Capture error:', e.message);
      if (recording) {
        try { await recording.stopAndUnloadAsync(); } catch (_) {}
      }
    }
  }

  async _transcribeAndCheck(uri, db) {
    try {
      // Read audio file as base64
      const base64Audio = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Delete file immediately (privacy — never stored)
      await FileSystem.deleteAsync(uri, { idempotent: true });

      // Call Google Speech-to-Text
      const response = await fetch(GOOGLE_SPEECH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: {
            encoding: 'LINEAR16',
            sampleRateHertz: 16000,
            languageCode: 'en-IN', // Change to your region
            enableAutomaticPunctuation: false,
            model: 'command_and_search', // Optimized for short commands
          },
          audio: { content: base64Audio },
        }),
      });

      const data = await response.json();

      if (!data.results || data.results.length === 0) {
        console.log('[Audio] No speech detected in recording');
        return;
      }

      const transcript = data.results
        .map((r) => r.alternatives?.[0]?.transcript || '')
        .join(' ')
        .toLowerCase()
        .trim();

      console.log(`[Audio] Transcription: "${transcript}"`);

      // Check for any keyword match
      const matchedKeyword = this.keywords.find((kw) =>
        transcript.includes(kw.toLowerCase())
      );

      if (matchedKeyword) {
        console.log(`[Audio] KEYWORD MATCHED: "${matchedKeyword}" in "${transcript}"`);
        if (this.onDistress) {
          this.onDistress({
            keyword: matchedKeyword,
            transcription: transcript,
            level: db,
          });
        }
      }

    } catch (err) {
      console.warn('[Audio] Speech API error:', err.message);
      // Clean up file on error
      if (uri) {
        try { await FileSystem.deleteAsync(uri, { idempotent: true }); } catch (_) {}
      }
    }
  }

  stop() {
    this.running = false;
    if (this.intervalID) {
      clearInterval(this.intervalID);
      this.intervalID = null;
    }
  }
}

export default new AudioDetectionService();