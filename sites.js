const DEFAULT_SITES = ["facebook.com", "instagram.com", "youtube.com", "x.com"];
const CUSTOM_SITES_KEY = "customSites";
const DISABLED_SITES_KEY = "disabledSites";

async function getBlockedSites() {
  const result = await chrome.storage.local.get(CUSTOM_SITES_KEY);
  const custom = Array.isArray(result[CUSTOM_SITES_KEY]) ? result[CUSTOM_SITES_KEY] : [];
  return [...DEFAULT_SITES, ...custom];
}

async function getActiveSites() {
  const [sites, result] = await Promise.all([getBlockedSites(), chrome.storage.local.get(DISABLED_SITES_KEY)]);
  const disabled = Array.isArray(result[DISABLED_SITES_KEY]) ? result[DISABLED_SITES_KEY] : [];
  return sites.filter(site => !disabled.includes(site));
}

function normalizeSite(input) {
  const value = input.trim();
  if (!value || /\s/.test(value)) throw new Error("Podaj prawidłową domenę.");
  const url = new URL(value.includes("://") ? value : `https://${value}`);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) throw new Error("Podaj prawidłową domenę.");
  const host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  if (host.length > 253 || !host.includes(".") || !host.split(".").every(part => /^(?!-)[a-z0-9-]{1,63}(?<!-)$/.test(part))) throw new Error("Podaj prawidłową domenę, np. example.com.");
  return host;
}

function matchSite(hostname, sites) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return sites.filter(site => host === site || host.endsWith(`.${site}`))
    .sort((a, b) => b.length - a.length)[0] || null;
}
