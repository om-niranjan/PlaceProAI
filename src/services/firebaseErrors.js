const firebaseMessages = {
  'auth/configuration-not-found': 'Firebase Authentication is not initialized for project placeproai-9fb24. In Firebase Console, open Authentication and select Get started, then enable Email/Password under Sign-in method and save. Enable Google or Facebook there too if you want those buttons to work.',
  'auth/operation-not-allowed': 'This sign-in method is disabled in Firebase. Enable it under Authentication → Sign-in method in project placeproai-9fb24.',
  'auth/unauthorized-domain': 'This website domain is not authorized for Firebase Authentication. Add localhost and your deployed website domain under Authentication → Settings → Authorized domains.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'The Firebase API key is invalid or belongs to another project. Copy the Web App configuration from project placeproai-9fb24 and update the VITE_FIREBASE_* settings.',
  'auth/email-already-in-use': 'An account already exists with this email. Sign in or reset its password instead.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'Choose a stronger password that meets the configured Firebase password policy.',
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/wrong-password': 'Email or password is incorrect.',
  'auth/user-not-found': 'No account exists for this email.',
  'auth/too-many-requests': 'Too many attempts. Wait a little before trying again.',
};

export function firebaseErrorMessage(error, fallback = 'Firebase sign-in failed. Please try again.') {
  if (error?.code && firebaseMessages[error.code]) return firebaseMessages[error.code];
  return error?.message?.replace(/^Firebase:\s*/i, '') || fallback;
}
