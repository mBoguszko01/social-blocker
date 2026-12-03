// Reels are identified by their route or a link belonging to the visible video.
// X has no equivalent Reels type here, so videos attached to posts are counted.
let currentKey = null;
let lastVideo = null;
let lastTime = null;
let watchedMs = 0;
let counted = false;
let lastTick = performance.now();
const videoIds = new WeakMap();
let nextVideoId = 0;

function contextAvailable() {
  try { return Boolean(chrome.runtime && chrome.runtime.id); } catch { return false; }
}

function mediaKey(video) {
  const host = location.hostname;
  if (host === "x.com" || host.endsWith(".x.com")) {
    const article = video.closest("article");
    const link = article?.querySelector('a[href*="/status/"]');
    const match = (link?.getAttribute("href") || location.pathname).match(/\/status\/(\d+)/);
    return match ? `x:${match[1]}` : null;
  }
  const isInstagram = host === "instagram.com" || host.endsWith(".instagram.com");
  const pattern = isInstagram
    ? /\/(?:reel|reels|p)\/([\w-]+)/ : /\/reel\/(\d+)/;
  const route = location.pathname.match(pattern);
  if (route) return route[0];
  let container = video;
  for (let depth = 0; container && depth < 8; depth++, container = container.parentElement) {
    const links = container.querySelectorAll?.(isInstagram ? 'a[href*="/reel/"], a[href*="/reels/"], a[href*="/p/"]' : 'a[href*="/reel/"]') || [];
    for (const link of links) {
      const match = link.getAttribute("href")?.match(pattern);
      if (match) return match[0];
    }
  }
  // Shared Reels can open in a dialog without a Reel URL on the chat page.
  // Limit the fallback to Instagram's direct-message viewer, not inline videos.
  if (isInstagram &&
      /^\/direct(?:\/|$)/.test(location.pathname) && video.closest('[role="dialog"]')) {
    const source = video.currentSrc || video.src || "";
    let identity = videoIds.get(video);
    if (!identity || identity.source !== source) {
      identity = { source, id: ++nextVideoId };
      videoIds.set(video, identity);
    }
    return `instagram-dialog:${identity.id}`;
  }
  return null;
}

const trackingInterval = setInterval(() => {
  try {
    if (!contextAvailable()) { clearInterval(trackingInterval); return; }
    const now = performance.now();
    const elapsed = Math.min(now - lastTick, 1000);
    lastTick = now;
    const candidates = Array.from(document.querySelectorAll("video"))
      .filter(video => !video.paused && !video.ended)
      .map(video => {
        const rect = video.getBoundingClientRect();
        const style = getComputedStyle(video);
        const area = Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0)) * Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));
        return { video, area, key: style.display !== "none" && style.visibility !== "hidden" && area > 0 ? mediaKey(video) : null };
      }).filter(item => item.key).sort((a, b) => b.area - a.area);
    const active = document.visibilityState === "visible" ? candidates[0] : null;
    if (!active) { lastVideo = null; lastTime = null; return; }
    if (active.key !== currentKey) {
      currentKey = active.key;
      lastVideo = null;
      lastTime = null;
      watchedMs = 0;
      counted = false;
    }
    const video = active.video;
    if (video === lastVideo && lastTime !== null) {
      const progress = video.currentTime - lastTime;
      if (progress > 0 && progress <= elapsed / 1000 * Math.max(video.playbackRate, 1) + 1) {
        watchedMs += Math.min(elapsed, progress * 1000 / Math.max(video.playbackRate, 0.01));
        reportReelPlayback();
      }
    }
    lastVideo = video;
    lastTime = video.currentTime;
    if (!counted && watchedMs >= 3000) {
      const key = currentKey;
      counted = true;
      chrome.runtime.sendMessage({ type: "social-reel-watched", videoId: key })
        .then(response => { if (!response?.ok && currentKey === key) counted = false; })
        .catch(() => {
          if (!contextAvailable()) clearInterval(trackingInterval);
          else if (currentKey === key) counted = false;
        });
    }
  } catch (error) {
    clearInterval(trackingInterval);
    if (contextAvailable() && !String(error?.message).includes("Extension context invalidated")) console.error("Nie udało się śledzić materiałów:", error);
  }
}, 250);
