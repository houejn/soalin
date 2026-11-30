import type { Timestamp } from "firebase/firestore";

export function toDate(value: Timestamp | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === "function") return value.toDate();
  return null;
}

export function formatDate(value: Timestamp | Date | null | undefined) {
  const date = toDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: Timestamp | Date | null | undefined) {
  const date = toDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDurationMinutes(minutes: number) {
  if (!minutes) return "Tanpa batas";
  return `${minutes} menit`;
}

export function formatSeconds(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(
      2,
      "0",
    )}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
    2,
    "0",
  )}`;
}

export function durationText(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  if (minutes === 0) return `${rest} detik`;
  return `${minutes} menit ${rest} detik`;
}

export function percentage(score: number, maxScore: number) {
  if (!maxScore) return 0;
  return Math.round((score / maxScore) * 100);
}

export function initials(name: string) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function plural(count: number, singular: string, pluralForm: string) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function truncate(value: string, length = 90) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (text.length <= length) return text;
  return `${text.slice(0, length - 1)}…`;
}

export function roleLabel(role: string) {
  return role === "examiner" ? "Examiner / Guru" : "Murid";
}

export function timerState(startedAt: Timestamp | null, durationMinutes: number) {
  const start = toDate(startedAt)?.getTime() || Date.now();
  const elapsed = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const limit = durationMinutes > 0 ? durationMinutes * 60 : 0;
  return {
    elapsed,
    remaining: limit > 0 ? Math.max(0, limit - elapsed) : 0,
    expired: limit > 0 && elapsed >= limit,
    limit,
  };
}
