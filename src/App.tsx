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
import { AddQuestionsPage } from "./pages/AddQuestionsPage";
import { AdminPage } from "./pages/AdminPage";
import { ArticlesPage } from "./pages/ArticlesPage";
import { AttemptPage } from "./pages/AttemptPage";
import { AuthPage } from "./pages/AuthPage";
import { ExamSearchPage } from "./pages/ExamSearchPage";
import { ProfileSearchPage } from "./pages/ProfileSearchPage";
import { CollectionEditorPage } from "./pages/CollectionEditorPage";
import { CollectionPage } from "./pages/CollectionPage";
import { ManageQuestionsPage } from "./pages/ManageQuestionsPage";
import { ComposeMessagePage } from "./pages/ComposeMessagePage";
import { ContentEditorPage } from "./pages/ContentEditorPage";
import { ContentViewPage } from "./pages/ContentViewPage";
import { CreateExamPage } from "./pages/CreateExamPage";
import { ExamDetailPage } from "./pages/ExamDetailPage";
import { FormatPage } from "./pages/FormatPage";
import { CreateGroupPage } from "./pages/CreateGroupPage";
import { GroupPage } from "./pages/GroupPage";
import { GroupsPage } from "./pages/GroupsPage";
import { HomePage } from "./pages/HomePage";
import { LandingPage } from "./pages/LandingPage";
import { ManageExamPage } from "./pages/ManageExamPage";
import { MaterialsPage } from "./pages/MaterialsPage";
import { MessageDetailPage } from "./pages/MessageDetailPage";
import { MessagesPage } from "./pages/MessagesPage";
import { MyContentPage } from "./pages/MyContentPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { ProfilePage } from "./pages/ProfilePage";
import { ResultPage } from "./pages/ResultPage";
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

function RootPage() {
  const { status, profile, error } = useAuth();

  if (status === "config-error") return <ConfigErrorPage />;
  if (status === "loading") return <Loading label="Memuat…" />;
  if (status === "error") {
    return (
      <div className="centered-page">
        <Notice kind="error" title="Tidak dapat memuat profil">
          <p>{error}</p>
          <p>Periksa koneksi dan konfigurasi Firestore.</p>
        </Notice>
      </div>
    );
  }
  if (status === "signedOut") return <LandingPage />;
  if (status === "needsProfile" || !profile) {
    return <Navigate to="/lengkapi-profil" replace />;
  }
  return (
    <Layout>
      <HomePage />
    </Layout>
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
        <Route path="/" element={<RootPage />} />
        <Route path="/masuk" element={<AuthGatePage />} />
        <Route path="/lengkapi-profil" element={<OnboardingGate />} />
        <Route path="/t/:postId" element={<ContentViewPage mode="post" />} />
        <Route path="/artikel" element={<ArticlesPage />} />
        <Route
          path="/artikel/:articleId"
          element={<ContentViewPage mode="article" />}
        />
        <Route path="/materi" element={<MaterialsPage />} />
        <Route
          path="/materi/:materialId"
          element={<ContentViewPage mode="material" />}
        />

        <Route element={<AuthGate />}>
          <Route element={<Layout />}>
            <Route path="/buat-ujian" element={<CreateExamPage />} />
            <Route
              path="/cari"
              element={<Navigate to="/cari-soal" replace />}
            />
            <Route path="/cari-soal" element={<ExamSearchPage />} />
            <Route path="/cari-profil" element={<ProfileSearchPage />} />
            <Route path="/soal" element={<ManageQuestionsPage />} />
            <Route path="/koleksi/baru" element={<CollectionEditorPage />} />
            <Route
              path="/koleksi/:collectionId"
              element={<CollectionPage />}
            />
            <Route path="/grup" element={<GroupsPage />} />
            <Route path="/grup/baru" element={<CreateGroupPage />} />
            <Route path="/grup/:groupId" element={<GroupPage />} />
            <Route path="/tulis" element={<MyContentPage />} />
            <Route path="/tulis/baru" element={<ContentEditorPage />} />
            <Route path="/tulis/:postId/edit" element={<ContentEditorPage />} />
            <Route path="/pesan" element={<MessagesPage />} />
            <Route path="/pesan/baru" element={<ComposeMessagePage />} />
            <Route path="/pesan/:messageId" element={<MessageDetailPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin/artikel/baru" element={<ContentEditorPage />} />
            <Route
              path="/admin/artikel/:articleId/edit"
              element={<ContentEditorPage />}
            />
            <Route path="/admin/materi/baru" element={<ContentEditorPage />} />
            <Route
              path="/admin/materi/:materialId/edit"
              element={<ContentEditorPage />}
            />
            <Route path="/format-soal" element={<FormatPage />} />
            <Route path="/u/:handle" element={<ProfilePage />} />
            <Route path="/ujian/:examId" element={<ExamDetailPage />} />
            <Route
              path="/ujian/:examId/kelola"
              element={<ManageExamPage />}
            />
            <Route
              path="/ujian/:examId/tambah-soal"
              element={<AddQuestionsPage />}
            />
            <Route path="/kerjakan/:attemptId" element={<AttemptPage />} />
            <Route path="/hasil/:attemptId" element={<ResultPage />} />
            <Route path="/pengaturan" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
