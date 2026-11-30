import { useEffect, useState } from "react";
import { getHealth, type ApiHealth } from "../lib/api";

export function ApiStatus() {
  const [health, setHealth] = useState<ApiHealth | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getHealth()
      .then((result) => {
        if (active) setHealth(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (failed) {
    return <span className="api-status api-status-bad">API penilaian tidak terjangkau</span>;
  }
  if (!health) {
    return <span className="api-status">Memeriksa API…</span>;
  }
  if (!health.aiConfigured || !health.adminConfigured) {
    return (
      <span className="api-status api-status-bad">
        API penilaian belum dikonfigurasi
      </span>
    );
  }
  return (
    <span className="api-status api-status-good">
      Penilaian siap · {health.model}
    </span>
  );
}
