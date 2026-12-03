// A heartbeat is sent only while a supported video is visibly advancing.
let lastReelHeartbeat = 0;
let reminderOpen = false;

function showReelReminder() {
  if (reminderOpen) return;
  reminderOpen = true;
  const host = document.createElement("div");
  host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647";
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
    .backdrop { position:fixed; inset:0; background:rgba(15,23,42,.7); display:flex; align-items:center; justify-content:center; padding:24px; box-sizing:border-box; font-family:Arial,sans-serif; }
    .card { width:min(440px,100%); background:white; color:#172a3d; border-radius:18px; padding:32px; box-sizing:border-box; text-align:center; box-shadow:0 12px 40px rgba(0,0,0,.3); }
    h2 { margin:0 0 14px; font-size:24px; } p { font-size:16px; line-height:1.5; }
    button { margin-top:12px; border:0; border-radius:9px; padding:12px 20px; background:#145da0; color:white; font-size:15px; font-weight:bold; cursor:pointer; }
    button:disabled { background:#66798c; cursor:default; }
  `;
  const backdrop = document.createElement("div");
  backdrop.className = "backdrop";
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  backdrop.setAttribute("aria-labelledby", "reminder-title");
  const card = document.createElement("div");
  card.className = "card";
  const title = document.createElement("h2");
  title.id = "reminder-title";
  title.textContent = "Może czas na przerwę?";
  const description = document.createElement("p");
  description.textContent = "Oglądasz rolki już od 10 minut. Daj sobie chwilę przerwy.";
  const button = document.createElement("button");
  button.disabled = true;
  card.append(title, description, button);
  backdrop.append(card);
  root.append(style, backdrop);
  document.documentElement.append(host);
  const unlockAt = Date.now() + 5000;
  function updateButton() {
    const remaining = Math.ceil((unlockAt - Date.now()) / 1000);
    if (remaining > 0) {
      button.textContent = `Zamknij za ${remaining} s`;
      setTimeout(updateButton, 250);
    } else {
      button.disabled = false;
      button.textContent = "Zamknij";
      button.focus();
    }
  }
  button.addEventListener("click", () => { if (!button.disabled) { host.remove(); reminderOpen = false; } });
  updateButton();
}

function reportReelPlayback() {
  if (reminderOpen) return;
  const now = performance.now();
  if (now - lastReelHeartbeat < 1000) return;
  lastReelHeartbeat = now;
  try {
    chrome.runtime.sendMessage({ type: "reel-playback-heartbeat" })
      .then(result => { if (result?.remind) showReelReminder(); })
      .catch(() => {});
  } catch { /* The extension may have been reloaded. */ }
}
