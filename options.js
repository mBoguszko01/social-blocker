const form = document.getElementById("password-form");
const passwordEnabled = document.getElementById("password-enabled");
const newPassword = document.getElementById("new-password");
const message = document.getElementById("message");

async function refreshPasswordState() {
  passwordEnabled.checked = await hasPassword();
}

passwordEnabled.addEventListener("change", async () => {
  passwordEnabled.disabled = true;
  try {
    const result = await chrome.storage.local.get(PASSWORD_KEY);
    if (passwordEnabled.checked && !result[PASSWORD_KEY]) {
      passwordEnabled.checked = false;
      message.className = "error";
      message.textContent = "Najpierw zapisz hasło.";
      newPassword.focus();
      return;
    }
    await chrome.storage.local.set({ passwordEnabled: passwordEnabled.checked });
    message.className = "";
    message.textContent = passwordEnabled.checked ? "Wymaganie hasła jest włączone." : "Wymaganie hasła jest wyłączone.";
  } catch {
    await refreshPasswordState();
    message.className = "error";
    message.textContent = "Nie udało się zmienić ustawienia.";
  } finally {
    passwordEnabled.disabled = false;
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true;
  message.className = "error";
  try {
    const length = Array.from(newPassword.value).length;
    if (length < 8 || length > 128) {
      message.textContent = "Hasło musi mieć od 8 do 128 znaków.";
    } else {
      await savePassword(newPassword.value);
      await chrome.storage.local.set({ passwordEnabled: true });
      form.reset();
      await refreshPasswordState();
      message.className = "";
      message.textContent = "Hasło zostało zapisane, a jego wymaganie włączone.";
    }
  } catch {
    message.textContent = "Nie udało się zapisać hasła. Spróbuj ponownie.";
  } finally {
    button.disabled = false;
  }
});

refreshPasswordState();

const siteList = document.getElementById("site-list");
const siteForm = document.getElementById("site-form");
const siteInput = document.getElementById("site-input");
const siteMessage = document.getElementById("site-message");

async function renderSites() {
  const [sites, activeSites] = await Promise.all([getBlockedSites(), getActiveSites()]);
  siteList.replaceChildren();
  for (const site of sites) {
    const item = document.createElement("li");
    const label = document.createElement("label");
    label.className = "toggle";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("role", "switch");
    input.checked = activeSites.includes(site);
    const slider = document.createElement("span");
    slider.className = "switch";
    slider.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.textContent = site;
    label.append(input, slider, name);
    item.append(label);
    input.addEventListener("change", async () => {
      input.disabled = true;
      try {
        const result = await chrome.storage.local.get(DISABLED_SITES_KEY);
        const disabled = Array.isArray(result[DISABLED_SITES_KEY]) ? result[DISABLED_SITES_KEY] : [];
        const next = disabled.filter(value => value !== site);
        if (!input.checked) next.push(site);
        await chrome.storage.local.set({ [DISABLED_SITES_KEY]: next });
      } catch {
        input.checked = !input.checked;
        siteMessage.className = "error";
        siteMessage.textContent = "Nie udało się zmienić ustawienia strony.";
      } finally {
        input.disabled = false;
      }
    });
    if (DEFAULT_SITES.includes(site)) {
      const fixed = document.createElement("span");
      fixed.className = "fixed";
      fixed.textContent = "Stała";
      item.append(fixed);
    } else {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Usuń";
      remove.setAttribute("aria-label", `Usuń ${site}`);
      remove.addEventListener("click", async () => {
        remove.disabled = true;
        try {
          const current = await getBlockedSites();
          await chrome.storage.local.set({ [CUSTOM_SITES_KEY]: current.filter(value => !DEFAULT_SITES.includes(value) && value !== site) });
          const result = await chrome.storage.local.get(DISABLED_SITES_KEY);
          const disabled = Array.isArray(result[DISABLED_SITES_KEY]) ? result[DISABLED_SITES_KEY] : [];
          await chrome.storage.local.set({ [DISABLED_SITES_KEY]: disabled.filter(value => value !== site) });
          siteMessage.className = "";
          siteMessage.textContent = `Usunięto ${site}.`;
        } catch {
          siteMessage.className = "error";
          siteMessage.textContent = "Nie udało się usunąć strony.";
          remove.disabled = false;
        }
      });
      item.append(remove);
    }
    siteList.append(item);
  }
}

siteForm.addEventListener("submit", async event => {
  event.preventDefault();
  const button = siteForm.querySelector("button");
  button.disabled = true;
  try {
    const site = normalizeSite(siteInput.value);
    const sites = await getBlockedSites();
    if (matchSite(site, sites)) throw new Error("Ta domena jest już na liście lub jest objęta inną pozycją.");
    await chrome.storage.local.set({ [CUSTOM_SITES_KEY]: [...sites.filter(value => !DEFAULT_SITES.includes(value)), site] });
    siteInput.value = "";
    siteMessage.className = "";
    siteMessage.textContent = `Dodano ${site}.`;
  } catch (error) {
    siteMessage.className = "error";
    siteMessage.textContent = error instanceof TypeError ? "Podaj prawidłową domenę." : error.message;
  } finally {
    button.disabled = false;
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes[CUSTOM_SITES_KEY] || changes[DISABLED_SITES_KEY])) renderSites();
});
renderSites();
