import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const required = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID'] as const;
const missing = required.filter((key) => !import.meta.env[key]);
export const firebaseReady = missing.length === 0;
export const firebaseSetupMessage = missing.length ? `Add ${missing.join(', ')} to your .env file and restart Vite.` : '';

const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'setup-required',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'setup-required.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'setup-required',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || 'setup-required',
});
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
