export const AVATAR_PALETTES = [
  { id: "blue", bg: "#e8efff", fg: "#1d4ed8", accent: "#93b4ff" },
  { id: "mint", bg: "#e5f7ef", fg: "#047857", accent: "#86dfbb" },
  { id: "sand", bg: "#fbf1df", fg: "#92400e", accent: "#f2c98a" },
  { id: "rose", bg: "#fdecef", fg: "#9f1239", accent: "#f4a6b8" },
  { id: "violet", bg: "#f1eafe", fg: "#6d28d9", accent: "#c4a7f7" },
  { id: "slate", bg: "#eef1f5", fg: "#334155", accent: "#a9b6c6" },
] as const;

export const AVATAR_PATTERNS = ["initials", "rings", "tiles"] as const;

export type AvatarPaletteId = (typeof AVATAR_PALETTES)[number]["id"];
export type AvatarPatternId = (typeof AVATAR_PATTERNS)[number];

export interface AvatarOptions {
  palette?: AvatarPaletteId;
  pattern?: AvatarPatternId;
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function avatarInitials(name: string) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function hash(value: string) {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) >>> 0;
  }
  return result;
}

export function defaultAvatarOptions(name: string): Required<AvatarOptions> {
  const seed = hash(name || "soalin");
  return {
    palette: AVATAR_PALETTES[seed % AVATAR_PALETTES.length].id,
    pattern: AVATAR_PATTERNS[seed % AVATAR_PATTERNS.length],
  };
}

export function createAvatarDataUrl(
  name: string,
  options: AvatarOptions = {},
): string {
  const defaults = defaultAvatarOptions(name);
  const palette =
    AVATAR_PALETTES.find((item) => item.id === (options.palette || defaults.palette)) ||
    AVATAR_PALETTES[0];
  const pattern = options.pattern || defaults.pattern;
  const initials = escapeXml(avatarInitials(name));
  const seed = hash(`${name}:${pattern}`);
  let decoration = "";

  if (pattern === "rings") {
    decoration = `
      <circle cx="54" cy="48" r="44" fill="${palette.accent}" opacity=".55"/>
      <circle cx="212" cy="212" r="58" fill="${palette.fg}" opacity=".12"/>
      <circle cx="206" cy="44" r="18" fill="${palette.fg}" opacity=".2"/>`;
  } else if (pattern === "tiles") {
    decoration = `
      <rect x="16" y="16" width="42" height="42" fill="${palette.accent}" opacity=".6" transform="rotate(${seed % 20} 37 37)"/>
      <rect x="198" y="198" width="44" height="44" fill="${palette.fg}" opacity=".13" transform="rotate(-${seed % 18} 220 220)"/>
      <rect x="198" y="22" width="24" height="24" fill="${palette.accent}" opacity=".5"/>`;
  } else {
    decoration = `
      <circle cx="26" cy="30" r="8" fill="${palette.accent}" opacity=".8"/>
      <circle cx="231" cy="220" r="14" fill="${palette.fg}" opacity=".12"/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
    <rect width="256" height="256" rx="44" fill="${palette.bg}"/>
    ${decoration}
    <text x="128" y="151" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="88" font-weight="700" fill="${palette.fg}">${initials}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
