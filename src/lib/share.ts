export async function shareLink(input: {
  title: string;
  text?: string;
  url?: string;
}) {
  const url = input.url || window.location.href;
  if (navigator.share) {
    try {
      await navigator.share({
        title: input.title,
        text: input.text || input.title,
        url,
      });
      return "shared";
    } catch {
      // fall through to clipboard
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
