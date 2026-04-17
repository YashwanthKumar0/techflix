import * as Location from 'expo-location';
import { getMapsLink } from '../utils/helpers';

class LocationService {
  constructor() {
    this.lastCoords = null;
    this.watchSub = null;
  }

  async requestPermission() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    return status === 'granted';
  }

  // Start watching location in background so we always have fresh coords
  async startWatching() {
    try {
      const granted = await this.requestPermission();
      if (!granted) return;

      // Keep updating coords in background while monitoring is active
      this.watchSub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 10000,   // update every 10 seconds
          distanceInterval: 10,  // or every 10 meters
        },
        (loc) => {
          this.lastCoords = loc.coords;
          console.log('[Location] Updated:', loc.coords.latitude, loc.coords.longitude);
        }
      );
    } catch (e) {
      console.warn('[Location] Watch error:', e.message);
    }
  }

  stopWatching() {
    if (this.watchSub) {
      this.watchSub.remove();
      this.watchSub = null;
    }
  }

  async getCoords() {
    // Try getting a fresh location first
    try {
      const granted = await this.requestPermission();
      if (granted) {
        // Try Last Known first (fastest)
        const last = await Location.getLastKnownPositionAsync({
          maxAge: 30000,         // accept if less than 30s old
          requiredAccuracy: 100, // within 100 meters
        });
        if (last) {
          this.lastCoords = last.coords;
          return last.coords;
        }

        // Fall back to fresh fetch with High accuracy
        const fresh = await Promise.race([
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
          }),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('timeout')), 10000)
          ),
        ]);
        this.lastCoords = fresh.coords;
        return fresh.coords;
      }
    } catch (e) {
      console.warn('[Location] getCoords error:', e.message);
    }

    // Return cached coords if fresh fetch failed
    return this.lastCoords;
  }

  async buildAlertMessage(userName, emergencyType) {
    const coords = await this.getCoords();

    const typeLabels = {
      fall:       'a possible FALL',
      crash:      'a possible CRASH / impact',
      seizure:    'a possible SEIZURE (shaking detected)',
      inactivity: 'prolonged INACTIVITY (no movement detected)',
      voice:      'a DISTRESS SOUND (loud cry/scream detected)',
    };
    const label = typeLabels[emergencyType] || 'a possible emergency';

    let locationPart;
    if (coords) {
      const link = getMapsLink(coords.latitude, coords.longitude);
      const accuracy = coords.accuracy ? ` (±${Math.round(coords.accuracy)}m)` : '';
      locationPart = `📍 Location${accuracy}: ${link}`;
    } else {
      locationPart = '📍 Location: Could not be determined. Please track their phone.';
    }

    return (
      `🚨 SILENTSIGNAL ALERT\n\n` +
      `${userName || 'Someone'} may be in danger.\n` +
      `Detected: ${label}\n\n` +
      `${locationPart}\n\n` +
      `Please check on them immediately or call emergency services.\n\n` +
      `⚠️ This is AI-detected. NOT a confirmed medical event.\n` +
      `SilentSignal – AI Emergency Detection`
    );
  }
}

export default new LocationService();