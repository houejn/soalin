import { createPortal } from "react-dom";

export function LoadingOverlay({
  open,
  label = "Memproses…",
}: {
  open: boolean;
  label?: string;
}) {
  if (!open) return null;
  return createPortal(
    <div className="loading-overlay" role="status" aria-live="polite">
      <div className="loading-card">
        <span className="spinner" aria-hidden="true" />
        <strong>{label}</strong>
      </div>
    </div>,
    document.body,
  );
}
