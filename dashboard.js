const period = document.getElementById("period");
const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function addItem(list, text) {
  const item = document.createElement("li");
  item.textContent = text;
  list.append(item);
}

async function renderDashboard() {
  const [data, activeSites] = await Promise.all([
    chrome.storage.local.get(["dailyAttempts", "blockingEnabled"]), getActiveSites()
  ]);
  const history = data.dailyAttempts || {};
  const today = history[dateKey(new Date())] || {};
  document.getElementById("today-total").textContent = Object.values(today).reduce((sum, value) => sum + value, 0);
  const todayList = document.getElementById("today-sites");
  todayList.replaceChildren();
  const todayEntries = Object.entries(today).filter(([, count]) => count > 0);
  if (!todayEntries.length) addItem(todayList, "Brak prób dzisiaj");
  for (const [site, count] of todayEntries) addItem(todayList, `${site}: ${count}`);

  document.getElementById("status").textContent = data.blockingEnabled === false ? "Blokada wyłączona" : "Blokada włączona";
  const activeList = document.getElementById("active-sites");
  activeList.replaceChildren();
  if (!activeSites.length) addItem(activeList, "Brak aktywnych stron");
  for (const site of activeSites) addItem(activeList, site);

  const dates = [];
  const ranking = {};
  for (let offset = Number(period.value) - 1; offset >= 0; offset--) {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - offset);
    const entries = history[dateKey(date)] || {};
    let total = 0;
    for (const [site, count] of Object.entries(entries)) {
      total += count;
      ranking[site] = (ranking[site] || 0) + count;
    }
    dates.push({ date, total });
  }
  const max = Math.max(1, ...dates.map(day => day.total));
  const chart = document.getElementById("chart");
  chart.replaceChildren();
  for (const day of dates) {
    const column = document.createElement("div");
    column.className = "bar-column";
    const value = document.createElement("span");
    value.textContent = day.total;
    const bar = document.createElement("div");
    bar.className = "bar";
    bar.style.height = `${Math.max(1, day.total / max * 75)}%`;
    const label = document.createElement("span");
    label.textContent = day.date.toLocaleDateString("pl-PL", { day: "2-digit", month: "2-digit" });
    column.title = `${label.textContent}: ${day.total}`;
    column.append(value, bar, label);
    chart.append(column);
  }
  const rankingList = document.getElementById("ranking");
  rankingList.replaceChildren();
  const ranked = Object.entries(ranking).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]);
  document.getElementById("ranking-empty").hidden = ranked.length > 0;
  for (const [site, count] of ranked) addItem(rankingList, `${site}: ${count}`);
}

period.addEventListener("change", renderDashboard);
document.getElementById("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && ["dailyAttempts", "blockingEnabled", CUSTOM_SITES_KEY, DISABLED_SITES_KEY].some(key => changes[key])) renderDashboard();
});
renderDashboard();
