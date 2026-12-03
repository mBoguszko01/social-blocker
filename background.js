importScripts("sites.js");

const STORAGE_KEY = "blockingEnabled";
const COUNTS_KEY = "dailyAttempts";
const VISITS_KEY = "dailyVisits";
const TIME_KEY = "dailyTimeMs";
const SESSION_KEY = "activeTrackingSession";
const ALARM_NAME = "tracking-checkpoint";
let queue = Promise.resolve();

function enqueue(task) {
  queue = queue.catch(error => console.error("Tracking error:", error)).then(task);
  return queue;
}

function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

async function addMetric(key, site, amount, date = localDateKey()) {
  const result = await chrome.storage.local.get(key);
  const data = result[key] || {};
  data[date] = data[date] || {};
  data[date][site] = (data[date][site] || 0) + amount;
  await chrome.storage.local.set({ [key]: data });
}

async function flushSession(now) {
  const result = await chrome.storage.session.get(SESSION_KEY);
  const session = result[SESSION_KEY];
  if (!session) return;
  // A long gap can include sleep; never attribute more than one checkpoint interval plus tolerance.
  let start = Math.max(session.since, now - 60000);
  while (start < now) {
    const date = new Date(start);
    const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
    const end = Math.min(now, midnight);
    await addMetric(TIME_KEY, session.site, end - start, localDateKey(date));
    start = end;
  }
  await chrome.storage.session.remove(SESSION_KEY);
}

async function reconcileTracking() {
  const now = Date.now();
  await flushSession(now);
  const state = await chrome.idle.queryState(60);
  if (state !== "active") return;
  const windows = await chrome.windows.getLastFocused();
  if (!windows.focused) return;
  const [tab] = await chrome.tabs.query({ active: true, windowId: windows.id });
  if (!tab || !tab.url) return;
  let url;
  try { url = new URL(tab.url); } catch { return; }
  if (!["http:", "https:"].includes(url.protocol)) return;
  const site = matchSite(url.hostname, await getBlockedSites());
  if (site) await chrome.storage.session.set({ [SESSION_KEY]: { site, since: now } });
}

function scheduleReconcile() { enqueue(reconcileTracking); }

chrome.runtime.onInstalled.addListener(() => {
  enqueue(async () => {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    if (result[STORAGE_KEY] === undefined) await chrome.storage.local.set({ [STORAGE_KEY]: true });
    await chrome.alarms.create(ALARM_NAME, { periodInMinutes: 0.5 });
    await reconcileTracking();
  });
});

chrome.runtime.onStartup.addListener(() => {
  enqueue(async () => {
    await chrome.storage.session.remove(SESSION_KEY);
    await chrome.alarms.create(ALARM_NAME, { periodInMinutes: 0.5 });
    await reconcileTracking();
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== "loading" || !tab.url) return;
  const urlString = tab.url;
  enqueue(async () => {
    let url;
    try { url = new URL(urlString); } catch { await reconcileTracking(); return; }
    if (["http:", "https:"].includes(url.protocol)) {
      const [sites, activeSites, settings] = await Promise.all([
        getBlockedSites(), getActiveSites(), chrome.storage.local.get(STORAGE_KEY)
      ]);
      const site = matchSite(url.hostname, sites);
      if (site) {
        const blocked = settings[STORAGE_KEY] !== false && Boolean(matchSite(url.hostname, activeSites));
        if (blocked) {
          const blockedPageUrl = chrome.runtime.getURL("blocked.html") + `?url=${encodeURIComponent(urlString)}`;
          await chrome.tabs.update(tabId, { url: blockedPageUrl }).catch(() => {});
          await addMetric(COUNTS_KEY, site, 1);
        } else {
          await addMetric(VISITS_KEY, site, 1);
        }
      }
    }
    await reconcileTracking();
  });
});

chrome.tabs.onActivated.addListener(scheduleReconcile);
chrome.tabs.onRemoved.addListener(scheduleReconcile);
chrome.windows.onFocusChanged.addListener(scheduleReconcile);
chrome.idle.setDetectionInterval(60);
chrome.idle.onStateChanged.addListener(scheduleReconcile);
chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name === ALARM_NAME) scheduleReconcile(); });
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "reel-playback-heartbeat" || !sender.tab || !sender.url) return;
  let url;
  try { url = new URL(sender.url); } catch { return; }
  if (url.protocol !== "https:" || !["youtube.com", "instagram.com", "facebook.com", "x.com"].some(host => url.hostname === host || url.hostname.endsWith(`.${host}`))) return;
  enqueue(async () => {
    const now = Date.now();
    const key = "reelPlaybackSession";
    const result = await chrome.storage.session.get(key);
    const previous = result[key];
    const gap = previous ? now - previous.lastSeen : 0;
    const elapsed = previous && gap >= 0 && gap <= 5000 ? previous.elapsed + Math.min(gap, 2000) : 0;
    const remind = elapsed >= 10 * 60 * 1000;
    await chrome.storage.session.set({ [key]: { lastSeen: now, elapsed: remind ? 0 : elapsed } });
    return remind;
  }).then(remind => sendResponse({ remind }), () => sendResponse({ remind: false }));
  return true;
});
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!sender.tab || !sender.url) return;
  let url;
  try { url = new URL(sender.url); } catch { return; }
  if (url.protocol !== "https:") return;
  let site;
  if (message?.type === "youtube-short-watched" && /^[\w-]{11}$/.test(message.videoId) && ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) {
    site = "youtube.com";
  } else if (message?.type === "social-reel-watched" && typeof message.videoId === "string" && message.videoId.length <= 200) {
    site = ["facebook.com", "instagram.com", "x.com"].find(host => url.hostname === host || url.hostname.endsWith(`.${host}`));
  }
  if (!site) return;
  enqueue(() => addMetric("dailyShorts", site, 1))
    .then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
  return true;
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && [STORAGE_KEY, CUSTOM_SITES_KEY, DISABLED_SITES_KEY].some(key => changes[key])) scheduleReconcile();
});
