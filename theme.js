const THEME_KEY = "colorTheme";
const THEMES = ["sky", "mint", "lavender", "peach", "slate"];

function applyTheme(value) {
  const theme = THEMES.includes(value) ? value : "sky";
  document.documentElement.dataset.theme = theme;
  for (const input of document.querySelectorAll('input[name="color-theme"]')) {
    input.checked = input.value === theme;
  }
}

chrome.storage.local.get(THEME_KEY).then(result => applyTheme(result[THEME_KEY])).catch(() => applyTheme("sky"));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[THEME_KEY]) applyTheme(changes[THEME_KEY].newValue);
});

const themeInputs = document.querySelectorAll('input[name="color-theme"]');
for (const input of themeInputs) {
  input.addEventListener("change", async () => {
    const message = document.getElementById("theme-message");
    for (const choice of themeInputs) choice.disabled = true;
    try {
      await chrome.storage.local.set({ [THEME_KEY]: input.value });
      message.className = "";
      message.textContent = "Paleta została zapisana.";
    } catch {
      const result = await chrome.storage.local.get(THEME_KEY).catch(() => ({}));
      applyTheme(result[THEME_KEY]);
      message.className = "error";
      message.textContent = "Nie udało się zapisać palety.";
    } finally {
      for (const choice of themeInputs) choice.disabled = false;
    }
  });
}
