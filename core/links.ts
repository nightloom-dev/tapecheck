/** Links come from the archive, so only ordinary web addresses pass. */
export function webLink(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null;
  } catch {
    return null;
  }
}

/** Opens the episode at the moment where the player supports it. Other sites open from the start. */
export function linkAtMoment(url: string, seconds: number): string {
  const parsed = new URL(url);
  const at = Math.max(0, Math.floor(seconds));
  const site = parsed.hostname.replace(/^(www|m|open|music)\./, "");
  if (site === "youtube.com" || site === "youtu.be") parsed.searchParams.set("t", `${at}s`);
  else if (site === "spotify.com" || site === "podcasts.apple.com") parsed.searchParams.set("t", String(at));
  else if (/\.(mp3|m4a|aac|ogg)$/i.test(parsed.pathname)) parsed.hash = `t=${at}`;
  return parsed.href;
}
