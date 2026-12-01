import { getAdminServices } from "./admin.js";

export class LoginError extends Error {
  constructor(message, status = 400, code = "LOGIN_FAILED") {
    super(message);
    this.name = "LoginError";
    this.status = status;
    this.code = code;
  }
}

function normalizeHandle(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 24);
}

function authEndpoint(apiKey) {
  const emulator = String(
    process.env.FIREBASE_AUTH_EMULATOR_HOST || "",
  ).trim();
  if (emulator) {
    return `http://${emulator}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(
      apiKey || "demo-key",
    )}`;
  }
  return `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(
    apiKey,
  )}`;
}

export async function loginWithUsername({ handle, password }) {
  const normalized = normalizeHandle(handle);
  if (!/^[a-z0-9][a-z0-9_-]{2,23}$/.test(normalized)) {
    throw new LoginError("Username atau kata sandi salah.", 401, "BAD_CREDENTIALS");
  }
  if (typeof password !== "string" || password.length < 8) {
    throw new LoginError("Username atau kata sandi salah.", 401, "BAD_CREDENTIALS");
  }

  const apiKey = String(
    process.env.FIREBASE_WEB_API_KEY ||
      process.env.VITE_FIREBASE_API_KEY ||
      "",
  ).trim();
  if (!apiKey && !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new LoginError(
      "Login username belum tersedia di server.",
      503,
      "LOGIN_NOT_CONFIGURED",
    );
  }

  let services;
  try {
    services = getAdminServices();
  } catch {
    throw new LoginError(
      "Login username belum tersedia di server.",
      503,
      "LOGIN_NOT_CONFIGURED",
    );
  }

  const { db, auth } = services;
  const handleSnap = await db.collection("handles").doc(normalized).get();
  if (!handleSnap.exists) {
    throw new LoginError("Username atau kata sandi salah.", 401, "BAD_CREDENTIALS");
  }
  const uid = String(handleSnap.data()?.uid || "");
  if (!uid) {
    throw new LoginError("Username atau kata sandi salah.", 401, "BAD_CREDENTIALS");
  }

  const account = await auth.getUser(uid).catch(() => null);
  if (!account?.email) {
    throw new LoginError("Username atau kata sandi salah.", 401, "BAD_CREDENTIALS");
  }

  let response;
  try {
    response = await fetch(authEndpoint(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: account.email,
        password,
        returnSecureToken: true,
      }),
      cache: "no-store",
    });
  } catch {
    throw new LoginError(
      "Login belum dapat diproses. Coba lagi.",
      502,
      "LOGIN_UNAVAILABLE",
    );
  }

  if (!response.ok) {
    throw new LoginError("Username atau kata sandi salah.", 401, "BAD_CREDENTIALS");
  }

  const token = await auth.createCustomToken(uid);
  return { ok: true, token };
}
