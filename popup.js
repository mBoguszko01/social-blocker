const STORAGE_KEY = "blockingEnabled";

const statusText = document.getElementById("status-text");
const toggleButton = document.getElementById("toggle-button");
const COUNTS_KEY = "dailyAttempts";
const unlockForm = document.getElementById("unlock-form");
const unlockPassword = document.getElementById("unlock-password");
const unlockError = document.getElementById("unlock-error");

function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

async function renderCounts() {
  const selectedDate = localDateKey();
  const [result, sites, activeSites] = await Promise.all([chrome.storage.local.get(COUNTS_KEY), getBlockedSites(), getActiveSites()]);
  if (localDateKey() !== selectedDate) return renderCounts();
  const counts = (result[COUNTS_KEY] || {})[selectedDate] || {};
  const siteList = document.getElementById("blocked-sites");
  const countList = document.getElementById("attempt-counts");
  siteList.replaceChildren();
  countList.replaceChildren();
  for (const site of sites) {
    if (activeSites.includes(site)) {
      const item = document.createElement("li");
      item.textContent = site;
      siteList.append(item);
    }
    const count = document.createElement("li");
    count.textContent = `${site}: ${counts[site] || 0}`;
    countList.append(count);
  }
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

function setBlockingEnabled(value) {
  return new Promise((resolve) => {
    chrome.storage.local.set({ [STORAGE_KEY]: value }, () => {
      resolve();
    });
  });
}

function render(enabled) {
  statusText.textContent = enabled ? "włączona" : "wyłączona";
  toggleButton.textContent = enabled ? "Wyłącz blokadę" : "Włącz blokadę";

  toggleButton.classList.remove("enabled", "disabled");
  toggleButton.classList.add(enabled ? "enabled" : "disabled");
}

async function init() {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && (changes[COUNTS_KEY] || changes[CUSTOM_SITES_KEY] || changes[DISABLED_SITES_KEY])) renderCounts();
  });
  await renderCounts();
  const enabled = await getBlockingEnabled();
  render(enabled);

  toggleButton.addEventListener("click", async () => {
    const currentValue = await getBlockingEnabled();
    if (currentValue && await hasPassword()) {
      unlockForm.hidden = false;
      unlockPassword.focus();
      return;
    }
    await setBlockingEnabled(!currentValue);
    unlockForm.hidden = true;
    render(!currentValue);
  });

  unlockForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = unlockForm.querySelector("button");
    submit.disabled = true;
    try {
      if (!await verifyPassword(unlockPassword.value)) {
        unlockError.textContent = "Nieprawidłowe hasło.";
        return;
      }
      await setBlockingEnabled(false);
      render(false);
      unlockForm.reset();
      unlockError.textContent = "";
      unlockForm.hidden = true;
    } catch {
      unlockError.textContent = "Nie udało się sprawdzić hasła. Spróbuj ponownie.";
    } finally {
      submit.disabled = false;
    }
  });
  document.getElementById("dashboard-button").addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") }));
}

init();
