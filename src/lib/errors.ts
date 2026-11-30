import { FirebaseError } from "firebase/app";

export function friendlyError(error: unknown): string {
  if (!error) return "Terjadi kesalahan yang tidak diketahui.";
  if (typeof error === "string") return error;
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case "permission-denied":
        return "Akses ditolak. Pastikan Firestore Rules sudah dipasang dan akunmu memiliki izin.";
      case "unauthenticated":
        return "Sesi masuk sudah berakhir. Muat ulang halaman lalu masuk kembali.";
      case "unavailable":
        return "Tidak dapat terhubung ke Firestore. Periksa koneksi internet.";
      case "failed-precondition":
        return "Firestore meminta indeks tambahan. Buka konsol Firebase untuk membuat indeks yang disarankan.";
      case "not-found":
        return "Data tidak ditemukan. Mungkin sudah dihapus atau tautannya salah.";
      case "already-exists":
        return "Data dengan identitas tersebut sudah dipakai.";
      case "resource-exhausted":
        return "Kuota Firestore atau batas permintaan tercapai. Coba lagi beberapa saat lagi.";
      case "deadline-exceeded":
        return "Permintaan melewati batas waktu. Coba lagi.";
      case "auth/popup-closed-by-user":
        return "Jendela masuk Google ditutup sebelum selesai.";
      case "auth/popup-blocked":
        return "Jendela masuk Google diblokir browser. Izinkan pop-up untuk situs ini.";
      case "auth/cancelled-popup-request":
        return "Permintaan masuk dibatalkan karena ada jendela lain yang dibuka.";
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        return "Email atau kata sandi tidak cocok.";
      case "auth/email-already-in-use":
        return "Email tersebut sudah terdaftar. Gunakan Masuk, bukan Daftar.";
      case "auth/weak-password":
        return "Kata sandi terlalu lemah. Gunakan minimal 6 karakter.";
      case "auth/invalid-email":
        return "Format email tidak valid.";
      case "auth/too-many-requests":
        return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
      case "auth/network-request-failed":
        return "Tidak dapat menghubungi layanan autentikasi. Periksa koneksi internet.";
      case "auth/operation-not-allowed":
        return "Metode masuk ini belum diaktifkan di Firebase Console.";
      case "auth/unauthorized-domain":
        return "Domain ini belum diizinkan di Firebase Authentication → Settings → Authorized domains.";
      default:
        return error.message || `Kesalahan Firebase (${error.code}).`;
    }
  }
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan. Coba lagi.";
}

export function logError(scope: string, error: unknown) {
  // Jangan menampilkan detail teknis ke pengguna, tetapi simpan untuk debugging.
  console.error(`[soalin:${scope}]`, error);
}
