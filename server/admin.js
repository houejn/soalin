import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

let cached = null;

function normalizePrivateKey(value) {
  return String(value || "").replace(/\\n/g, "\n").trim();
}

function readServiceAccount() {
  const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (raw) {
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error(
        "FIREBASE_SERVICE_ACCOUNT_JSON tidak valid. Pastikan isinya JSON utuh.",
      );
    }
    return {
      projectId: parsed.project_id || parsed.projectId,
      clientEmail: parsed.client_email || parsed.clientEmail,
      privateKey: normalizePrivateKey(
        parsed.private_key || parsed.privateKey,
      ),
    };
  }

  return {
    projectId: String(process.env.FIREBASE_PROJECT_ID || "").trim(),
    clientEmail: String(process.env.FIREBASE_CLIENT_EMAIL || "").trim(),
    privateKey: normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY),
  };
}

export function adminConfigured() {
  if (
    process.env.FIRESTORE_EMULATOR_HOST ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST
  ) {
    return Boolean(process.env.FIREBASE_PROJECT_ID || "demo-soalin");
  }
  const account = readServiceAccount();
  return Boolean(
    account.projectId && account.clientEmail && account.privateKey,
  );
}

export function getAdminServices() {
  if (cached) return cached;

  const usingEmulator = Boolean(
    process.env.FIRESTORE_EMULATOR_HOST ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST,
  );
  const projectId =
    String(process.env.FIREBASE_PROJECT_ID || "").trim() ||
    (usingEmulator ? "demo-soalin" : "");

  let app;
  if (getApps().length > 0) {
    app = getApps()[0];
  } else if (usingEmulator) {
    app = initializeApp({ projectId });
  } else {
    const account = readServiceAccount();
    if (!account.projectId || !account.clientEmail || !account.privateKey) {
      throw new Error(
        "Firebase Admin belum dikonfigurasi. Isi FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, dan FIREBASE_PRIVATE_KEY.",
      );
    }
    app = initializeApp({
      credential: cert({
        projectId: account.projectId,
        clientEmail: account.clientEmail,
        privateKey: account.privateKey,
      }),
      projectId: account.projectId,
    });
  }

  const db = getFirestore(app);
  const auth = getAuth(app);
  cached = { app, db, auth };
  return cached;
}
