const params = new URLSearchParams(window.location.search);
const blockedUrl = params.get("url");

if (blockedUrl) {
  const blockedUrlElement = document.getElementById("blocked-url");

  if (blockedUrlElement) {
    blockedUrlElement.textContent = blockedUrl;
  }
}