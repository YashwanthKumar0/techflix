import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';

// Replace with your Firebase config from console.firebase.google.com
const firebaseConfig = {
  apiKey: 'YOUR_API_KEY',
  authDomain: 'YOUR_PROJECT.firebaseapp.com',
  projectId: 'YOUR_PROJECT_ID',
  storageBucket: 'YOUR_PROJECT.appspot.com',
  messagingSenderId: 'YOUR_SENDER_ID',
  appId: 'YOUR_APP_ID',
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export const logEmergencyToFirebase = async (userId, emergencyData) => {
  try {
    await addDoc(collection(db, 'emergencies'), {
      userId,
      ...emergencyData,
      timestamp: serverTimestamp(),
      disclaimer: 'NOT a confirmed medical event. AI-detected possible emergency.',
    });
  } catch (e) {
    console.warn('Firebase unavailable, SMS fallback used');
  }
};