const period = document.getElementById("period");
const metric = document.getElementById("metric");
const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
function formatTime(ms) {
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  return hours ? `${hours} godz. ${minutes} min` : minutes ? `${minutes} min ${seconds % 60} s` : `${seconds} s`;
}
function formatMetric(value) { return metric.value === "dailyTimeMs" ? formatTime(value) : String(value); }

function addItem(list, text) {
  const item = document.createElement("li");
  item.textContent = text;
  list.append(item);
}

async function renderDashboard() {
  const data = await chrome.storage.local.get(["dailyAttempts", "dailyVisits", "dailyTimeMs", "dailyShorts", "blockingEnabled"]);
  const history = data[metric.value] || {};
  const today = (data.dailyAttempts || {})[dateKey(new Date())] || {};
  const shorts = (data.dailyShorts || {})[dateKey(new Date())] || {};
  document.getElementById("shorts-total").textContent = Object.values(shorts).reduce((sum, count) => sum + count, 0);
  const shortsList = document.getElementById("shorts-sites");
  shortsList.replaceChildren();
  for (const site of ["youtube.com", "facebook.com", "instagram.com", "x.com"]) addItem(shortsList, `${site}: ${shorts[site] || 0}`);
  document.getElementById("today-total").textContent = Object.values(today).reduce((sum, value) => sum + value, 0);
  const todayList = document.getElementById("today-sites");
  todayList.replaceChildren();
  const todayEntries = Object.entries(today).filter(([, count]) => count > 0);
  if (!todayEntries.length) addItem(todayList, "Brak prób dzisiaj");
  for (const [site, count] of todayEntries) addItem(todayList, `${site}: ${count}`);

  for (const [key, prefix] of [["dailyVisits", "visits"], ["dailyTimeMs", "time"]]) {
    const values = (data[key] || {})[dateKey(new Date())] || {};
    const total = Object.values(values).reduce((sum, value) => sum + value, 0);
    const display = value => key === "dailyTimeMs" ? formatTime(value) : String(value);
    document.getElementById(`${prefix}-total`).textContent = display(total);
    const list = document.getElementById(`${prefix}-sites`);
    list.replaceChildren();
    const entries = Object.entries(values).filter(([, value]) => value > 0);
    if (!entries.length) addItem(list, "Brak danych dzisiaj");
    for (const [site, value] of entries) addItem(list, `${site}: ${display(value)}`);
  }

  document.getElementById("status").textContent = data.blockingEnabled === false ? "Blokada wyłączona" : "Blokada włączona";
  document.getElementById("status-bar").classList.toggle("off", data.blockingEnabled === false);
  const blockingToggle = document.getElementById("blocking-toggle");
  blockingToggle.checked = data.blockingEnabled !== false;
  blockingToggle.disabled = false;

  const dates = [];
  for (let offset = Number(period.value) - 1; offset >= 0; offset--) {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - offset);
    const entries = history[dateKey(date)] || {};
    let total = 0;
    for (const count of Object.values(entries)) total += count;
    dates.push({ date, total });
  }
  const max = Math.max(1, ...dates.map(day => day.total));
  const chart = document.getElementById("chart");
  chart.replaceChildren();
  for (const day of dates) {
    const column = document.createElement("div");
    column.className = "bar-column";
    const value = document.createElement("span");
    value.textContent = formatMetric(day.total);
    const bar = document.createElement("div");
    bar.className = "bar";
    bar.style.height = `${Math.max(1, day.total / max * 75)}%`;
    const label = document.createElement("span");
    label.textContent = day.date.toLocaleDateString("pl-PL", { day: "2-digit", month: "2-digit" });
    column.title = `${label.textContent}: ${formatMetric(day.total)}`;
    column.append(value, bar, label);
    chart.append(column);
  }
}

const blockingToggle = document.getElementById("blocking-toggle");
const unlockDialog = document.getElementById("unlock-dialog");
const unlockForm = document.getElementById("unlock-form");
const unlockPassword = document.getElementById("unlock-password");
const unlockError = document.getElementById("unlock-error");
blockingToggle.addEventListener("change", async () => {
  const desired = blockingToggle.checked;
  blockingToggle.disabled = true;
  try {
    if (!desired && await hasPassword()) {
      blockingToggle.checked = true;
      unlockForm.reset();
      unlockError.textContent = "";
      unlockDialog.showModal();
      unlockPassword.focus();
    } else {
      await chrome.storage.local.set({ blockingEnabled: desired });
    }
  } catch {
    unlockError.textContent = "Nie udało się zmienić blokady.";
  } finally {
    await renderDashboard();
  }
});
unlockForm.addEventListener("submit", async event => {
  event.preventDefault();
  const submit = unlockForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    if (!await verifyPassword(unlockPassword.value)) {
      unlockError.textContent = "Nieprawidłowe hasło.";
      return;
    }
    await chrome.storage.local.set({ blockingEnabled: false });
    unlockDialog.close();
    unlockForm.reset();
  } catch {
    unlockError.textContent = "Nie udało się sprawdzić hasła lub zapisać ustawienia.";
  } finally {
    submit.disabled = false;
  }
});
document.getElementById("unlock-cancel").addEventListener("click", () => unlockDialog.close());
period.addEventListener("change", renderDashboard);
metric.addEventListener("change", renderDashboard);
document.getElementById("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && ["dailyAttempts", "dailyVisits", "dailyTimeMs", "dailyShorts", "blockingEnabled", CUSTOM_SITES_KEY, DISABLED_SITES_KEY].some(key => changes[key])) renderDashboard();
});
renderDashboard();
