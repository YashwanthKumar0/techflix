import { Linking, Platform } from 'react-native';

export const calcMagnitude = (x, y, z) =>
  Math.sqrt(x * x + y * y + z * z);

export const rollingAverage = (arr) =>
  arr.length === 0 ? 0 : arr.reduce((a, b) => a + b, 0) / arr.length;

export const stdDev = (arr) => {
  if (arr.length < 2) return 0;
  const avg = rollingAverage(arr);
  const squareDiffs = arr.map((v) => Math.pow(v - avg, 2));
  return Math.sqrt(rollingAverage(squareDiffs));
};

export const getMapsLink = (lat, lng) =>
  `https://maps.google.com/?q=${lat},${lng}`;

export const openSMS = (phone, message) => {
  const encoded = encodeURIComponent(message);
  const url =
    Platform.OS === 'ios'
      ? `sms:${phone}&body=${encoded}`
      : `sms:${phone}?body=${encoded}`;
  Linking.openURL(url).catch(() => {});
};

export const isValidPhone = (phone) =>
  /^\+?[0-9]{7,15}$/.test(phone.replace(/\s/g, ''));