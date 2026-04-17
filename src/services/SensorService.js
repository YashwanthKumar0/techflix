import { Accelerometer, Gyroscope } from 'expo-sensors';
import { DETECTION } from '../utils/constants';

class SensorService {
  constructor() {
    this.accelSub = null;
    this.gyroSub = null;
    this.gyroData = { x: 0, y: 0, z: 0 };
    this.callback = null;
    this.running = false;
  }

  start(onData) {
    // Always stop cleanly before restarting
    this.stop();

    this.callback = onData;
    this.running = true;

    Accelerometer.setUpdateInterval(DETECTION.NORMAL_INTERVAL_MS);
    Gyroscope.setUpdateInterval(DETECTION.NORMAL_INTERVAL_MS);

    // Gyro just keeps latest value
    this.gyroSub = Gyroscope.addListener((g) => {
      this.gyroData = g;
    });

    // Accel drives the main detection loop
    this.accelSub = Accelerometer.addListener((accel) => {
      if (this.callback) {
        this.callback({ accel, gyro: this.gyroData });
      }
    });
  }

  stop() {
    if (this.accelSub) { this.accelSub.remove(); this.accelSub = null; }
    if (this.gyroSub) { this.gyroSub.remove(); this.gyroSub = null; }
    this.callback = null;
    this.running = false;
  }

  setHighFrequency() {
    Accelerometer.setUpdateInterval(DETECTION.ANOMALY_INTERVAL_MS);
    Gyroscope.setUpdateInterval(DETECTION.ANOMALY_INTERVAL_MS);
  }

  setNormalFrequency() {
    Accelerometer.setUpdateInterval(DETECTION.NORMAL_INTERVAL_MS);
    Gyroscope.setUpdateInterval(DETECTION.NORMAL_INTERVAL_MS);
  }

  isRunning() {
    return this.running;
  }

  // Collect 30 samples at rest to get baseline
  async calibrate() {
    return new Promise((resolve) => {
      const samples = [];
      Accelerometer.setUpdateInterval(50);
      const sub = Accelerometer.addListener((data) => {
        samples.push(data);
        if (samples.length >= 30) {
          sub.remove();
          resolve({
            x: samples.reduce((s, d) => s + d.x, 0) / samples.length,
            y: samples.reduce((s, d) => s + d.y, 0) / samples.length,
            z: samples.reduce((s, d) => s + d.z, 0) / samples.length,
          });
        }
      });
    });
  }
}

export default new SensorService();