// Count each continuous visit to a Short after three seconds of visible playback.
let currentId = null;
let watchedMs = 0;
let counted = false;
let lastTick = performance.now();
let lastVideo = null;
let lastVideoTime = null;

function contextAvailable() {
  try { return Boolean(chrome.runtime && chrome.runtime.id); }
  catch { return false; }
}

const trackingInterval = setInterval(() => {
  try {
  // Reloading the extension invalidates scripts already running in open tabs.
  if (!contextAvailable()) {
    clearInterval(trackingInterval);
    return;
  }
  const now = performance.now();
  const elapsed = Math.min(now - lastTick, 1000);
  lastTick = now;
  const match = location.pathname.match(/^\/shorts\/([\w-]+)/);
  const id = match ? match[1] : null;
  if (id !== currentId) {
    currentId = id;
    watchedMs = 0;
    counted = false;
    lastVideo = null;
    lastVideoTime = null;
  }
  if (!id) return;

  // YouTube may keep several players in the DOM; only the visible player counts.
  const videos = Array.from(document.querySelectorAll("video")).filter(element => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth && style.visibility !== "hidden" && style.display !== "none" && !element.paused && !element.ended;
  });
  const video = videos.sort((a, b) => {
    const area = element => {
      const rect = element.getBoundingClientRect();
      return Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0)) * Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));
    };
    return area(b) - area(a);
  })[0];
  if (video && document.visibilityState === "visible" && video === lastVideo && lastVideoTime !== null) {
    const progress = video.currentTime - lastVideoTime;
    // Measure real playback time, including playback rates other than 1x.
    // Large jumps are seeks, not time spent watching.
    if (progress > 0 && progress <= elapsed / 1000 * Math.max(video.playbackRate, 1) + 1) {
      watchedMs += Math.min(elapsed, progress * 1000 / Math.max(video.playbackRate, 0.01));
      reportReelPlayback();
    }
  }
  lastVideo = document.visibilityState === "visible" ? video || null : null;
  lastVideoTime = lastVideo ? lastVideo.currentTime : null;
  if (!counted && watchedMs >= 3000) {
    counted = true;
    try {
      chrome.runtime.sendMessage({ type: "youtube-short-watched", videoId: id })
        .then(response => { if (!response?.ok && currentId === id) counted = false; })
        .catch(() => {
          if (!contextAvailable()) clearInterval(trackingInterval);
          else if (currentId === id) counted = false;
        });
    } catch (error) {
      if (!contextAvailable() || String(error?.message).includes("Extension context invalidated")) clearInterval(trackingInterval);
      else {
        console.error("Nie udało się zapisać Shortsa:", error);
        if (currentId === id) counted = false;
      }
    }
  }
  } catch (error) {
    if (!contextAvailable() || String(error?.message).includes("Extension context invalidated")) {
      clearInterval(trackingInterval);
      return;
    }
    clearInterval(trackingInterval);
    console.error("Nie udało się śledzić Shortsów:", error);
  }
}, 250);
