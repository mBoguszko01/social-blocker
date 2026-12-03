const STORAGE_KEY = "blockingEnabled";

const statusText = document.getElementById("status-text");
const toggleButton = document.getElementById("toggle-button");
const COUNTS_KEY = "dailyAttempts";
const VISITS_KEY = "dailyVisits";
const TIME_KEY = "dailyTimeMs";
const unlockForm = document.getElementById("unlock-form");
const unlockPassword = document.getElementById("unlock-password");
const unlockError = document.getElementById("unlock-error");

function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

async function renderCounts() {
  const selectedDate = localDateKey();
  const result = await chrome.storage.local.get([COUNTS_KEY, VISITS_KEY, TIME_KEY]);
  if (localDateKey() !== selectedDate) return renderCounts();
  const total = key => Object.values((result[key] || {})[selectedDate] || {}).reduce((sum, value) => sum + value, 0);
  document.getElementById("blocked-total").textContent = total(COUNTS_KEY);
  document.getElementById("visits-total").textContent = total(VISITS_KEY);
  const seconds = Math.floor(total(TIME_KEY) / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  document.getElementById("time-total").textContent = hours ? `${hours} godz. ${minutes} min` : minutes ? `${minutes} min ${seconds % 60} s` : `${seconds} s`;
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
    if (area === "local" && (changes[COUNTS_KEY] || changes[VISITS_KEY] || changes[TIME_KEY])) renderCounts();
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
