import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth, firebaseConfigError, requireAuth } from "../lib/firebase";
import { getProfile } from "../lib/db";
import { requestUsernameLogin } from "../lib/api";
import { friendlyError, logError } from "../lib/errors";
import type { UserProfile } from "../types";

export type AuthStatus =
  | "loading"
  | "signedOut"
  | "needsProfile"
  | "ready"
  | "error"
  | "config-error";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  profile: UserProfile | null;
  error: string;
  configError: string;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signInWithUsername: (handle: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  reloadUser: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const googleProvider = new GoogleAuthProvider();

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(
    firebaseConfigError ? "config-error" : "loading",
  );
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState("");
  const alive = useRef(true);
  const currentUidRef = useRef<string | null>(null);
  const statusRef = useRef<AuthStatus>(status);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const loadProfile = useCallback(async (firebaseUser: User) => {
    const loaded = await getProfile(firebaseUser.uid);
    if (!alive.current) return loaded;
    setProfile(loaded);
    setStatus(loaded ? "ready" : "needsProfile");
    return loaded;
  }, []);

  useEffect(() => {
    alive.current = true;
    if (firebaseConfigError || !auth) {
      setStatus("config-error");
      return () => {
        alive.current = false;
      };
    }

    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        if (!alive.current) return;
        setUser(firebaseUser);
        if (!firebaseUser) {
          currentUidRef.current = null;
          setProfile(null);
          setStatus("signedOut");
          setError("");
          return;
        }
        // Firebase dapat memancarkan event auth lagi saat token diperbarui.
        // Jangan mengosongkan form onboarding atau memuat ulang halaman
        // ketika pengguna yang sama sudah dikenal.
        if (
          currentUidRef.current === firebaseUser.uid &&
          (statusRef.current === "needsProfile" ||
            statusRef.current === "ready")
        ) {
          setUser(firebaseUser);
          return;
        }
        currentUidRef.current = firebaseUser.uid;
        setStatus("loading");
        try {
          await loadProfile(firebaseUser);
          setError("");
        } catch (loadError) {
          logError("auth-profile", loadError);
          setError(friendlyError(loadError));
          setStatus("error");
        }
      },
      (authError) => {
        logError("auth-state", authError);
        setError(friendlyError(authError));
        setStatus("error");
      },
    );

    return () => {
      alive.current = false;
      unsubscribe();
    };
  }, [loadProfile]);

  const signInGoogle = useCallback(async () => {
    setError("");
    await signInWithPopup(requireAuth(), googleProvider);
  }, []);

  const signInEmail = useCallback(async (email: string, password: string) => {
    setError("");
    await signInWithEmailAndPassword(requireAuth(), email.trim(), password);
  }, []);

  const signInWithUsername = useCallback(
    async (handle: string, password: string) => {
      setError("");
      const token = await requestUsernameLogin(handle, password);
      await signInWithCustomToken(requireAuth(), token);
    },
    [],
  );

  const signUpEmail = useCallback(async (email: string, password: string) => {
    setError("");
    const credential = await createUserWithEmailAndPassword(
      requireAuth(),
      email.trim(),
      password,
    );
    await sendEmailVerification(credential.user).catch(() => {
      // Verifikasi bisa dikirim ulang dari banner/settings.
    });
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(requireAuth(), email.trim());
  }, []);

  const sendVerificationEmail = useCallback(async () => {
    const current = requireAuth().currentUser;
    if (!current) throw new Error("Masuk terlebih dahulu.");
    if (current.emailVerified) return;
    await sendEmailVerification(current);
    await current.reload();
    setUser(requireAuth().currentUser);
  }, []);

  const reloadUser = useCallback(async () => {
    const current = requireAuth().currentUser;
    if (!current) return;
    await current.reload();
    setUser(requireAuth().currentUser);
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(requireAuth());
    setProfile(null);
    setStatus("signedOut");
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!requireAuth().currentUser) {
      setProfile(null);
      setStatus("signedOut");
      return null;
    }
    const loaded = await loadProfile(requireAuth().currentUser!);
    return loaded;
  }, [loadProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      profile,
      error,
      configError: firebaseConfigError,
      signInGoogle,
      signInEmail,
      signInWithUsername,
      signUpEmail,
      resetPassword,
      sendVerificationEmail,
      reloadUser,
      signOutUser,
      refreshProfile,
    }),
    [
      status,
      user,
      profile,
      error,
      signInGoogle,
      signInEmail,
      signInWithUsername,
      signUpEmail,
      resetPassword,
      sendVerificationEmail,
      reloadUser,
      signOutUser,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth harus dipakai di dalam AuthProvider.");
  }
  return context;
}
