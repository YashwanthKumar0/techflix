import { calcMagnitude, rollingAverage, stdDev } from '../utils/helpers';
import { DETECTION, EMERGENCY_TYPES } from '../utils/constants';

class DetectionEngine {
  constructor() {
    this._initState();
    this.onEmergency = null;
    this.enabled = false;
    this.lastAlertTime = 0;
  }

  _initState() {
    // Rolling history buffers
    this.magHistory = [];           // recent magnitude values
    this.axisXHistory = [];         // X axis for seizure oscillation
    this.gyroMagHistory = [];

    // Fall state machine
    this.fallPhase = 'idle';        // 'idle' | 'freeFall' | 'waitingImpact'
    this.freeFallStart = 0;
    this.impactTime = 0;

    // Seizure
    this.seizureWindowStart = 0;
    this.seizureDirectionChanges = 0;
    this.lastAxisXSign = null;

    // Inactivity
    this.lastMotionTime = Date.now();
    this.inactivityTimerID = null;
    this.baselineMag = 1.0;         // ~1g at rest (phone flat on table)
  }

  setEmergencyCallback(fn) {
    this.onEmergency = fn;
  }

  enable() {
    this.enabled = true;
    this._initState();
    this._startInactivityWatch();
  }

  disable() {
    this.enabled = false;
    this._clearInactivityTimer();
  }

  // ─────────────────────────────────────────────
  // MAIN ENTRY — called every sensor tick
  // ─────────────────────────────────────────────
  process({ accel, gyro }) {
    if (!this.enabled) return;

    const { x, y, z } = accel;
    const mag = calcMagnitude(x, y, z);
    const gyroMag = calcMagnitude(gyro.x, gyro.y, gyro.z);

    // Maintain rolling history (50 samples = ~5 seconds at 10Hz)
    this.magHistory.push(mag);
    if (this.magHistory.length > 50) this.magHistory.shift();

    this.axisXHistory.push(x);
    if (this.axisXHistory.length > 40) this.axisXHistory.shift();

    this.gyroMagHistory.push(gyroMag);
    if (this.gyroMagHistory.length > 20) this.gyroMagHistory.shift();

    // Track motion for inactivity detection
    const delta = Math.abs(mag - this.baselineMag);
    if (delta > DETECTION.INACTIVITY_THRESHOLD) {
      this.lastMotionTime = Date.now();
      this._restartInactivityTimer();
    }

    // Run all detections
    this._detectFall(mag, gyroMag);
    this._detectCrash(mag);
    this._detectSeizure(mag, x, gyroMag);
  }

  // ─────────────────────────────────────────────
  // 1. FALL DETECTION
  // State machine: idle → freeFall → waitingImpact → trigger
  // ─────────────────────────────────────────────
  _detectFall(mag, gyroMag) {
    const now = Date.now();

    switch (this.fallPhase) {
      case 'idle':
        // Detect free fall: magnitude drops near 0 (weightlessness)
        if (mag < DETECTION.FREE_FALL_THRESHOLD) {
          this.fallPhase = 'freeFall';
          this.freeFallStart = now;
        }
        break;

      case 'freeFall':
        if (mag < DETECTION.FREE_FALL_THRESHOLD) {
          // Still in free fall — check minimum duration met
          const duration = now - this.freeFallStart;
          if (duration >= DETECTION.FREE_FALL_MIN_DURATION) {
            // Long enough free fall — now wait for impact
            this.fallPhase = 'waitingImpact';
          }
        } else {
          // Exited free fall too quickly (bumped, not a real fall)
          this.fallPhase = 'idle';
        }
        break;

      case 'waitingImpact':
        if (mag > DETECTION.IMPACT_THRESHOLD) {
          // IMPACT detected after free fall!
          this.impactTime = now;
          this.fallPhase = 'idle';

          // Check stillness after impact (person lying still = fell)
          setTimeout(() => {
            const recentAvg = rollingAverage(this.magHistory.slice(-10));
            const delta = Math.abs(recentAvg - this.baselineMag);
            // If nearly still → it's a real fall
            if (delta < 0.3) {
              this._trigger(EMERGENCY_TYPES.FALL, {
                freeFallDurationMs: this.impactTime - this.freeFallStart,
                impactMagnitude: mag,
              });
            }
          }, DETECTION.POST_FALL_INACTIVITY_TIME);

        } else if (now - this.freeFallStart > 1500) {
          // Been waiting too long — not a fall
          this.fallPhase = 'idle';
        }
        break;
    }
  }

  // ─────────────────────────────────────────────
  // 2. CRASH DETECTION
  // Single sudden massive spike (car crash, hard drop on concrete)
  // ─────────────────────────────────────────────
  _detectCrash(mag) {
    // To avoid triggering on normal falls, crash requires:
    // - Very high magnitude spike
    // - NOT preceded by a free fall phase (that would be a fall)
    if (
      mag > DETECTION.CRASH_THRESHOLD &&
      this.fallPhase === 'idle'
    ) {
      this._trigger(EMERGENCY_TYPES.CRASH, { peakMagnitude: mag });
    }
  }

  // ─────────────────────────────────────────────
  // 3. SEIZURE DETECTION
  // Rapid rhythmic oscillation in X axis + confirmed by gyro rotation
  // ─────────────────────────────────────────────
  _detectSeizure(mag, axisX, gyroMag) {
    const now = Date.now();

    // Only count as seizure if in mid-range acceleration (not crash, not still)
    const isMidRange =
      mag > DETECTION.SEIZURE_ACCEL_MIN &&
      mag < DETECTION.SEIZURE_ACCEL_MAX;

    if (!isMidRange) return;

    // Count direction reversals in X axis
    const currentSign = axisX > 0 ? 1 : -1;
    if (this.lastAxisXSign !== null && currentSign !== this.lastAxisXSign) {
      this.seizureDirectionChanges++;
    }
    this.lastAxisXSign = currentSign;

    // Check if window just started
    if (this.seizureWindowStart === 0) {
      this.seizureWindowStart = now;
    }

    // Check window expiry
    if (now - this.seizureWindowStart >= DETECTION.SEIZURE_WINDOW_MS) {
      const changes = this.seizureDirectionChanges;
      const avgGyro = rollingAverage(this.gyroMagHistory);

      // Trigger if: enough direction changes AND gyro confirms rotation
      if (
        changes >= DETECTION.SEIZURE_DIRECTION_CHANGES &&
        avgGyro > DETECTION.SEIZURE_GYRO_THRESHOLD
      ) {
        this._trigger(EMERGENCY_TYPES.SEIZURE, {
          directionChanges: changes,
          avgGyroMag: avgGyro.toFixed(2),
        });
      }

      // Reset window
      this.seizureWindowStart = now;
      this.seizureDirectionChanges = 0;
    }
  }

  // ─────────────────────────────────────────────
  // 4. INACTIVITY DETECTION
  // If no motion for PROLONGED_INACTIVITY_MS → send check-in alert
  // ─────────────────────────────────────────────
  _startInactivityWatch() {
    this._clearInactivityTimer();
    this.inactivityTimerID = setTimeout(() => {
      this._trigger(EMERGENCY_TYPES.INACTIVITY, {
        inactiveFor: DETECTION.PROLONGED_INACTIVITY_MS,
      });
    }, DETECTION.PROLONGED_INACTIVITY_MS);
  }

  _restartInactivityTimer() {
    this._clearInactivityTimer();
    this.inactivityTimerID = setTimeout(() => {
      this._trigger(EMERGENCY_TYPES.INACTIVITY, {
        inactiveFor: DETECTION.PROLONGED_INACTIVITY_MS,
      });
    }, DETECTION.PROLONGED_INACTIVITY_MS);
  }

  _clearInactivityTimer() {
    if (this.inactivityTimerID) {
      clearTimeout(this.inactivityTimerID);
      this.inactivityTimerID = null;
    }
  }

  // ─────────────────────────────────────────────
  // TRIGGER — cooldown guard prevents spam
  // ─────────────────────────────────────────────
  _trigger(type, data = {}) {
    const now = Date.now();
    if (now - this.lastAlertTime < DETECTION.ALERT_COOLDOWN_MS) return;
    this.lastAlertTime = now;

    console.log(`[DetectionEngine] TRIGGERED: ${type}`, data);
    if (this.onEmergency) {
      this.onEmergency({ type, data, timestamp: now });
    }
  }
}

export default new DetectionEngine();