// Which embeds are allowed, rebuilt from a parsed id so only known providers can be framed.
// No dependencies, so the dashboard editor can use it in the browser.

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function youtubeId(u: URL): string | null {
  const host = u.hostname.toLowerCase();
  let candidate = "";
  if (host === "youtu.be") {
    candidate = u.pathname.replace(/^\/+/, "").split("/")[0];
  } else if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) {
    if (u.pathname === "/watch") candidate = u.searchParams.get("v") ?? "";
    else {
      const parts = u.pathname.replace(/^\/+/, "").split("/");
      candidate = parts.length > 1 && ["embed", "shorts", "live", "v"].includes(parts[0]) ? parts[1] : "";
    }
  } else return null;
  return YT_ID.test(candidate) ? candidate : null;
}

function vimeoId(u: URL): string | null {
  if (!["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(u.hostname.toLowerCase())) return null;
  return /\/(?:video\/)?(\d{6,12})(?:\/|$)/.exec(u.pathname)?.[1] ?? null;
}

function instagramCode(u: URL): [string, string] | null {
  if (!["instagram.com", "www.instagram.com"].includes(u.hostname.toLowerCase())) return null;
  const m = /^\/(p|reel|tv)\/([A-Za-z0-9_-]{5,40})\/?/.exec(u.pathname);
  return m ? [m[1], m[2]] : null;
}

function tweetId(u: URL): string | null {
  if (!["twitter.com", "www.twitter.com", "x.com", "www.x.com", "mobile.twitter.com"].includes(u.hostname.toLowerCase())) return null;
  return /^\/[A-Za-z0-9_]{1,15}\/status\/(\d{5,25})/.exec(u.pathname)?.[1] ?? null;
}

export function embedSrc(source: unknown): { provider: string; src: string; ratio: string } | null {
  if (typeof source !== "string" || !/^https?:\/\//.test(source)) return null;
  const u = parse(source);
  if (!u) return null;
  const yt = youtubeId(u);
  if (yt) return { provider: "youtube", src: `https://www.youtube-nocookie.com/embed/${yt}`, ratio: "ratio-16x9" };
  const vm = vimeoId(u);
  if (vm) return { provider: "vimeo", src: `https://player.vimeo.com/video/${vm}?dnt=1`, ratio: "ratio-16x9" };
  const ig = instagramCode(u);
  if (ig) return { provider: "instagram", src: `https://www.instagram.com/${ig[0]}/${ig[1]}/embed`, ratio: "ratio-social" };
  const tw = tweetId(u);
  if (tw) return { provider: "x", src: `https://platform.twitter.com/embed/Tweet.html?id=${tw}&dnt=true`, ratio: "ratio-social" };
  return null;
}
