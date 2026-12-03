importScripts("sites.js");

const STORAGE_KEY = "blockingEnabled";
const COUNTS_KEY = "dailyAttempts";
let countQueue = Promise.resolve();

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function recordAttempt(site, date) {
  // Serialize read-modify-write operations so simultaneous tabs do not lose counts.
  countQueue = countQueue.catch(() => {}).then(async () => {
    const result = await chrome.storage.local.get(COUNTS_KEY);
    const counts = result[COUNTS_KEY] || {};
    counts[date] = counts[date] || {};
    counts[date][site] = (counts[date][site] || 0) + 1;
    await chrome.storage.local.set({ [COUNTS_KEY]: counts });
  });
  return countQueue;
}

function redirectToBlockedPage(tabId, blockedUrl) {
  const blockedPageUrl =
    chrome.runtime.getURL("blocked.html") +
    `?url=${encodeURIComponent(blockedUrl)}`;

  chrome.tabs.update(tabId, { url: blockedPageUrl });
}

function getBlockingEnabled() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      if (result[STORAGE_KEY] === undefined) {
        resolve(true);
        return;
      }

      resolve(Boolean(result[STORAGE_KEY]));
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get([STORAGE_KEY], (result) => {
    if (result[STORAGE_KEY] === undefined) {
      chrome.storage.local.set({ [STORAGE_KEY]: true });
    }
  });
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== "loading") return;
  if (!tab.url) return;

  const blockingEnabled = await getBlockingEnabled();
  if (!blockingEnabled) return;

  let url;
  try { url = new URL(tab.url); } catch { return; }
  if (!["http:", "https:"].includes(url.protocol)) return;
  const site = matchSite(url.hostname, await getActiveSites());
  if (site) {
    const date = localDateKey();
    redirectToBlockedPage(tabId, tab.url);
    await recordAttempt(site, date);
  }
});
