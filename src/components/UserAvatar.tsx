import { createAvatarDataUrl } from "../lib/avatar";

export function UserAvatar({
  name,
  photoURL,
  size = "md",
  shape = "circle",
}: {
  name: string;
  photoURL?: string;
  size?: "sm" | "md" | "lg" | "xl";
  shape?: "circle" | "square";
}) {
  return (
    <img
      className={`avatar avatar-${size} avatar-${shape}`}
      src={photoURL || createAvatarDataUrl(name)}
      alt=""
      referrerPolicy="no-referrer"
    />
  );
}
