import { useEffect } from "react";
import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { Loading, Notice } from "./components/Feedback";
import { Layout } from "./components/Layout";
import { AttemptPage } from "./pages/AttemptPage";
import { AuthPage } from "./pages/AuthPage";
import { ExamDetailPage } from "./pages/ExamDetailPage";
import { FormatPage } from "./pages/FormatPage";
import { HomePage } from "./pages/HomePage";
import { ManageExamPage } from "./pages/ManageExamPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { ProfilePage } from "./pages/ProfilePage";
import { ResultPage } from "./pages/ResultPage";
import { SearchPage } from "./pages/SearchPage";
import { SettingsPage } from "./pages/SettingsPage";

function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "auto", block: "start" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [location.pathname, location.search, location.hash]);
  return null;
}

function ConfigErrorPage() {
  return (
    <div className="centered-page">
      <div className="notice notice-error">
        <h1>Konfigurasi Firebase belum lengkap</h1>
        <p>
          Aplikasi membutuhkan variabel Firebase sebelum bisa dipakai. Buat
          berkas <code>.env.local</code> dari <code>.env.example</code>, lalu
          isi:
        </p>
        <pre className="json-example">
{`VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...`}
        </pre>
        <p>
          Petunjuk lengkap ada di <code>INSTRUCTIONS.md</code>. Untuk Vercel,
          tambahkan variabel yang sama di Project Settings → Environment
          Variables, lalu redeploy.
        </p>
      </div>
      <p>
        <a className="button" href="/">
          Muat ulang
        </a>
      </p>
    </div>
  );
}

function AuthGate() {
  const { status, error, profile, signOutUser } = useAuth();
  const location = useLocation();

  if (status === "config-error") return <ConfigErrorPage />;
  if (status === "loading") return <Loading label="Memeriksa sesi…" />;
  if (status === "error") {
    return (
      <div className="centered-page">
        <Notice kind="error" title="Tidak dapat memuat profil">
          <p>{error}</p>
          <p>
            Pastikan Firestore sudah dibuat, rules sudah dipasang, dan domain
            ini diizinkan untuk Authentication.
          </p>
        </Notice>
        <button
          type="button"
          className="button"
          onClick={() => window.location.reload()}
        >
          Muat ulang
        </button>{" "}
        <button
          type="button"
          className="button"
          onClick={() => {
            void signOutUser();
          }}
        >
          Keluar dari akun
        </button>
      </div>
    );
  }
  if (status === "signedOut") {
    return <Navigate to="/masuk" replace state={{ from: location }} />;
  }
  if (status === "needsProfile" || !profile) {
    return <Navigate to="/lengkapi-profil" replace />;
  }
  return <Outlet />;
}

function OnboardingGate() {
  const { status } = useAuth();
  if (status === "config-error") return <ConfigErrorPage />;
  if (status === "loading") return <Loading label="Memeriksa sesi…" />;
  if (status === "signedOut") return <Navigate to="/masuk" replace />;
  if (status === "ready") return <Navigate to="/" replace />;
  return <OnboardingPage />;
}

function AuthGatePage() {
  const { status } = useAuth();
  if (status === "ready") return <Navigate to="/" replace />;
  if (status === "needsProfile") return <Navigate to="/lengkapi-profil" replace />;
  return <AuthPage />;
}

export function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/masuk" element={<AuthGatePage />} />
        <Route path="/lengkapi-profil" element={<OnboardingGate />} />
        <Route element={<AuthGate />}>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/cari" element={<SearchPage />} />
            <Route path="/format-soal" element={<FormatPage />} />
            <Route path="/u/:handle" element={<ProfilePage />} />
            <Route path="/ujian/:examId" element={<ExamDetailPage />} />
            <Route
              path="/ujian/:examId/kelola"
              element={<ManageExamPage />}
            />
            <Route path="/kerjakan/:attemptId" element={<AttemptPage />} />
            <Route path="/hasil/:attemptId" element={<ResultPage />} />
            <Route path="/pengaturan" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </>
  );
}
