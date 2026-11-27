// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, FacebookAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAbipnXTWv-VSH2pTkIdNSdPFmvzCx_VNY",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "placepro-ai-recruitx.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "placepro-ai-recruitx",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "placepro-ai-recruitx.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "516211123494",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:516211123494:web:2803f4384dee1cc3348de7",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-9ZTH7L272B"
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
export const db = getFirestore(app);

// Social Auth Providers
export const googleProvider = new GoogleAuthProvider();
export const facebookProvider = new FacebookAuthProvider();
