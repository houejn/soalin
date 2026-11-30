import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  setPersistence,
  type Auth,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const missing = Object.entries(firebaseConfig)
  .filter(([, value]) => !String(value || "").trim())
  .map(([key]) => key);

export const firebaseConfigError =
  missing.length > 0
    ? `Konfigurasi Firebase belum lengkap. Variabel yang kosong: ${missing.join(", ")}. Isi .env.local lalu jalankan ulang server.`
    : "";

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (!firebaseConfigError) {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // Persistence gagal bukan alasan untuk menghentikan aplikasi.
  });

  // Hanya untuk QA lokal. Jangan aktifkan di Vercel.
  if (import.meta.env.VITE_USE_FIREBASE_EMULATOR === "true") {
    const marker = "__soalinEmulatorsConnected";
    if (!(globalThis as Record<string, unknown>)[marker]) {
      (globalThis as Record<string, unknown>)[marker] = true;
      connectAuthEmulator(auth, "http://127.0.0.1:9099", {
        disableWarnings: true,
      });
      connectFirestoreEmulator(db, "127.0.0.1", 8080);
    }
  }
}

export { app, auth, db };

export function requireAuth(): Auth {
  if (!auth) throw new Error(firebaseConfigError || "Firebase Auth tidak siap.");
  return auth;
}

export function requireDb(): Firestore {
  if (!db) throw new Error(firebaseConfigError || "Firestore tidak siap.");
  return db;
}
