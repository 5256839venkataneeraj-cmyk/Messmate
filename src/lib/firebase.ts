import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaV3Provider,
  type AppCheck,
} from 'firebase/app-check';
import { getAI, GoogleAIBackend, type AI } from 'firebase/ai';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

declare global {
  interface Window {
    FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
  }
}

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim(),
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim(),
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim(),
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim(),
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
};

/**
 * Returns true when required Firebase Web App env vars are present.
 * Allows the offline-first PWA to run without crashing when Firebase is not configured.
 */
export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

const FIREBASE_SINGLETON_KEY = Symbol.for('messmate.firebase.singletons');

interface FirebaseSingletons {
  app: FirebaseApp | null;
  appCheck: AppCheck | null;
  ai: AI | null;
  auth: Auth | null;
  firestore: Firestore | null;
}

function getSingletons(): FirebaseSingletons {
  const host = globalThis as Record<symbol, FirebaseSingletons | undefined>;
  if (!host[FIREBASE_SINGLETON_KEY]) {
    host[FIREBASE_SINGLETON_KEY] = {
      app: null,
      appCheck: null,
      ai: null,
      auth: null,
      firestore: null,
    };
  }
  return host[FIREBASE_SINGLETON_KEY];
}

/**
 * Lazily initializes and returns the singleton FirebaseApp if configured.
 */
export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) {
    return null;
  }
  const singletons = getSingletons();
  if (!singletons.app) {
    singletons.app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  return singletons.app;
}

/**
 * Initializes Firebase App Check using:
 * - Debug token in local development (self.FIREBASE_APPCHECK_DEBUG_TOKEN)
 * - Free standard reCAPTCHA v3 provider in production (Spark-plan compatible)
 */
export function getFirebaseAppCheck(): AppCheck | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const singletons = getSingletons();
  if (singletons.appCheck) {
    return singletons.appCheck;
  }

  const app = getFirebaseApp();
  if (!app) {
    return null;
  }

  const recaptchaSiteKey = import.meta.env.VITE_FIREBASE_RECAPTCHA_SITE_KEY?.trim();

  if (import.meta.env.DEV) {
    const envDebugToken = import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN?.trim();
    (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string }).FIREBASE_APPCHECK_DEBUG_TOKEN =
      envDebugToken && envDebugToken.length > 0 ? envDebugToken : true;

    singletons.appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(recaptchaSiteKey || 'dev-debug-placeholder'),
      isTokenAutoRefreshEnabled: true,
    });
    return singletons.appCheck;
  }

  // Production: only initialize App Check when a free reCAPTCHA v3 site key is provided
  if (recaptchaSiteKey) {
    singletons.appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }

  return singletons.appCheck;
}

/**
 * Initializes Firebase AI Logic using the Gemini Developer API backend (free Spark tier).
 * Returns null if Firebase env vars are not configured.
 */
export function getFirebaseAI(): AI | null {
  const singletons = getSingletons();
  if (singletons.ai) {
    return singletons.ai;
  }

  const app = getFirebaseApp();
  if (!app) {
    return null;
  }

  // Ensure App Check is initialized before AI requests are sent
  getFirebaseAppCheck();

  singletons.ai = getAI(app, { backend: new GoogleAIBackend() });
  return singletons.ai;
}

export const firebaseApp: FirebaseApp | null = getFirebaseApp();
export const appCheck: AppCheck | null = getFirebaseAppCheck();
export const ai: AI | null = getFirebaseAI();

/**
 * Lazily returns Firebase Auth instance when Firebase env vars are configured.
 */
export function getFirebaseAuth(): Auth | null {
  const singletons = getSingletons();
  if (singletons.auth) {
    return singletons.auth;
  }
  const app = getFirebaseApp();
  if (!app) {
    return null;
  }
  singletons.auth = getAuth(app);
  return singletons.auth;
}

/**
 * Lazily returns Cloud Firestore instance when Firebase env vars are configured.
 */
export function getFirebaseFirestore(): Firestore | null {
  const singletons = getSingletons();
  if (singletons.firestore) {
    return singletons.firestore;
  }
  const app = getFirebaseApp();
  if (!app) {
    return null;
  }
  getFirebaseAppCheck();
  singletons.firestore = getFirestore(app);
  return singletons.firestore;
}
