import { createAvatarDataUrl } from "../lib/avatar";

export function UserAvatar({
  name,
  photoURL,
  size = "md",
}: {
  name: string;
  photoURL?: string;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  return (
    <img
      className={`avatar avatar-${size}`}
      src={photoURL || createAvatarDataUrl(name)}
      alt=""
      referrerPolicy="no-referrer"
    />
  );
}
