import { requireAuth } from "./firebase";

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 0, code = "API_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function parseError(response: Response) {
  try {
    const data = await response.json();
    return {
      message:
        typeof data?.error === "string"
          ? data.error
          : "Permintaan belum dapat diproses.",
      code: typeof data?.code === "string" ? data.code : "API_ERROR",
    };
  } catch {
    return {
      message: "Server mengembalikan respons yang tidak dapat dibaca.",
      code: "INVALID_RESPONSE",
    };
  }
}

export interface GradeResponse {
  ok: true;
  attemptId: string;
  score: number;
  maxScore: number;
  percentage: number;
  correctCount: number;
  partialCount: number;
  wrongCount: number;
  blankCount: number;
  model: string;
  aiUsed: boolean;
  gradingNote?: string;
}

export async function requestGrade(
  attemptId: string,
  answers: Record<string, unknown>,
): Promise<GradeResponse> {
  const user = requireAuth().currentUser;
  if (!user) {
    throw new ApiError(
      "Sesi masuk sudah berakhir. Masuk kembali lalu kirim ulang.",
      401,
      "UNAUTHENTICATED",
    );
  }

  const token = await user.getIdToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 75_000);

  let response: Response;
  try {
    response = await fetch("/api/grade", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ attemptId, answers }),
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    if ((error as Error)?.name === "AbortError") {
      throw new ApiError(
        "Penilaian melewati batas waktu. Jawaban tetap tersimpan; coba kirim lagi.",
        0,
        "TIMEOUT",
      );
    }
    throw new ApiError(
      "Tidak dapat menghubungi server penilaian. Periksa koneksi internet.",
      0,
      "NETWORK",
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const parsed = await parseError(response);
    throw new ApiError(parsed.message, response.status, parsed.code);
  }

  let data: GradeResponse;
  try {
    data = (await response.json()) as GradeResponse;
  } catch {
    throw new ApiError(
      "Respons penilaian tidak dapat dibaca. Coba lagi.",
      response.status,
      "INVALID_RESPONSE",
    );
  }
  if (!data?.ok) {
    throw new ApiError("Penilaian belum berhasil. Coba lagi.", 0, "GRADE_FAILED");
  }
  return data;
}

export async function requestUsernameLogin(
  handle: string,
  password: string,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  let response: Response;
  try {
    response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ handle, password }),
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (error) {
    if ((error as Error)?.name === "AbortError") {
      throw new ApiError("Login melewati batas waktu. Coba lagi.", 0, "TIMEOUT");
    }
    throw new ApiError("Tidak dapat menghubungi server login.", 0, "NETWORK");
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    const parsed = await parseError(response);
    throw new ApiError(parsed.message, response.status, parsed.code);
  }
  const data = (await response.json()) as { ok?: boolean; token?: string };
  if (!data?.ok || !data.token) {
    throw new ApiError("Login belum berhasil. Coba lagi.", 0, "LOGIN_FAILED");
  }
  return data.token;
}

export interface ApiHealth {
  ok: boolean;
  aiConfigured: boolean;
  adminConfigured: boolean;
  model: string;
  error?: string;
}

export async function getHealth(): Promise<ApiHealth> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch("/api/health", {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error("Health check gagal.");
    }
    return (await response.json()) as ApiHealth;
  } finally {
    clearTimeout(timer);
  }
}
