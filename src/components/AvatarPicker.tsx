import { useMemo, useState } from "react";
import {
  AVATAR_PALETTES,
  AVATAR_PATTERNS,
  createAvatarDataUrl,
  defaultAvatarOptions,
  type AvatarPaletteId,
  type AvatarPatternId,
} from "../lib/avatar";

export function AvatarPicker({
  name,
  value,
  onChange,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const defaults = useMemo(() => defaultAvatarOptions(name), [name]);
  const [palette, setPalette] = useState<AvatarPaletteId>(defaults.palette);
  const [pattern, setPattern] = useState<AvatarPatternId>(defaults.pattern);

  function update(nextPalette: AvatarPaletteId, nextPattern: AvatarPatternId) {
    setPalette(nextPalette);
    setPattern(nextPattern);
    onChange(createAvatarDataUrl(name, { palette: nextPalette, pattern: nextPattern }));
  }

  return (
    <div className="avatar-picker">
      <div className="avatar-picker-preview">
        <img src={value || createAvatarDataUrl(name, { palette, pattern })} alt="" />
        <div>
          <strong>Foto profil</strong>
          <p className="muted small">
            Dibuat otomatis dari nama. Pilih warna dan pola, tanpa upload file.
          </p>
        </div>
      </div>
      <div className="avatar-picker-options">
        <span className="small muted">Warna</span>
        <div className="swatches">
          {AVATAR_PALETTES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`swatch${palette === item.id ? " active" : ""}`}
              style={{ background: item.bg, color: item.fg }}
              onClick={() => update(item.id, pattern)}
              aria-label={`Warna ${item.id}`}
            >
              Aa
            </button>
          ))}
        </div>
        <span className="small muted">Pola</span>
        <div className="pattern-buttons">
          {AVATAR_PATTERNS.map((item) => (
            <button
              key={item}
              type="button"
              className={`button button-small${pattern === item ? " active" : ""}`}
              onClick={() => update(palette, item)}
            >
              {item === "initials" ? "Inisial" : item === "rings" ? "Lingkar" : "Kotak"}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
