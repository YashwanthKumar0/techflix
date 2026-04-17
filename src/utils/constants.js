export const DETECTION = {
  // ─── ACCELEROMETER (Expo units = g-force, NOT m/s²) ───
  // Phone lying still on table = magnitude ~1.0
  // Phone in free fall        = magnitude ~0.0 to 0.3
  // Phone dropped + impact    = magnitude spike 2.5–4.0+
  // Hard tap against palm     = magnitude 3.0–5.0+
  // Seizure shaking           = rapid oscillation 1.5–3.5

  FREE_FALL_THRESHOLD: 0.4,      // g — below this = free fall detected
  FREE_FALL_MIN_DURATION: 80,    // ms — must be in free fall this long (short drop)
  IMPACT_THRESHOLD: 2.2,         // g — spike after fall = impact
  CRASH_THRESHOLD: 3.0,          // g — sudden brutal spike = crash
  INACTIVITY_THRESHOLD: 0.15,    // g — delta from baseline; below = no motion
  POST_FALL_INACTIVITY_TIME: 2500, // ms — wait after impact, check stillness

  // ─── SEIZURE ───
  SEIZURE_ACCEL_MIN: 1.5,        // g — minimum magnitude during shake
  SEIZURE_ACCEL_MAX: 4.0,        // g — max before it's classified as crash
  SEIZURE_DIRECTION_CHANGES: 6,  // number of axis reversals in window
  SEIZURE_WINDOW_MS: 2000,       // ms window to count reversals

  // ─── GYROSCOPE (rad/s) ───
  SEIZURE_GYRO_THRESHOLD: 1.5,   // rad/s — rotation speed confirming seizure

  // ─── AUDIO ───
  AUDIO_LOUD_DB: -15,            // dBFS — above this = loud sound (shout/clap)
  AUDIO_CHECK_MS: 800,           // ms between audio checks

  // ─── TIMING ───
  PROLONGED_INACTIVITY_MS: 30000, // ms — 30s for demo (change to 300000 for 5min)
  CONFIRMATION_SECONDS: 30,       // seconds user has to cancel alert
  ALERT_COOLDOWN_MS: 10000,       // ms — don't re-trigger within this window

  // ─── SAMPLING ───
  NORMAL_INTERVAL_MS: 100,        // ms — normal polling (100ms = 10Hz)
  ANOMALY_INTERVAL_MS: 50,        // ms — during anomaly (50ms = 20Hz)
};

export const COLORS = {
  danger: '#FF2D2D',
  warning: '#FF8C00',
  safe: '#00C853',
  background: '#0A0A0A',
  surface: '#1A1A1A',
  surfaceLight: '#2A2A2A',
  text: '#FFFFFF',
  textMuted: '#888888',
  accent: '#FF4444',
};

export const EMERGENCY_TYPES = {
  FALL: 'fall',
  CRASH: 'crash',
  SEIZURE: 'seizure',
  INACTIVITY: 'inactivity',
  VOICE: 'voice',
};
