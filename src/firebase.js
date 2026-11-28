// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, FacebookAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDMAFRCpJhMNO8cAF6N37FkLYkd3ano8HQ",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "placeproai-9fb24.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "placeproai-9fb24",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "placeproai-9fb24.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "553303351529",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:553303351529:web:1f1cc20f977d22dffbd078",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-KVNE0LPDBX"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
if (typeof window !== 'undefined') {
  isSupported().then((supported) => {
    if (supported && firebaseConfig.measurementId) getAnalytics(app);
  }).catch(() => {});
}

// Initialize and Export Services
export const auth = getAuth(app);

// Social Auth Providers
export const googleProvider = new GoogleAuthProvider();
export const facebookProvider = new FacebookAuthProvider();
