import { useEffect } from "react";
import { createPortal } from "react-dom";

export function Toast({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onClose, 3200);
    return () => window.clearTimeout(timer);
  }, [message, onClose]);

  if (!message) return null;
  return createPortal(
    <div className="toast" role="status" aria-live="polite">
      {message}
    </div>,
    document.body,
  );
}
