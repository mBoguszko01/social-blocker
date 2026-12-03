const PASSWORD_KEY = "passwordCredentials";
const PASSWORD_ITERATIONS = 600000;

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  if (typeof hex !== "string" || !/^(?:[0-9a-f]{2})+$/i.test(hex)) throw new Error("Invalid credentials");
  return Uint8Array.from(hex.match(/../g), (byte) => parseInt(byte, 16));
}

async function derivePassword(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
}

async function hasPassword() {
  const result = await chrome.storage.local.get([PASSWORD_KEY, "passwordEnabled"]);
  return Boolean(result[PASSWORD_KEY]) && result.passwordEnabled !== false;
}

async function verifyPassword(password) {
  const result = await chrome.storage.local.get(PASSWORD_KEY);
  const credentials = result[PASSWORD_KEY];
  if (!credentials) return false;
  const expected = hexToBytes(credentials.hash);
  const actual = await derivePassword(password, hexToBytes(credentials.salt), credentials.iterations);
  let difference = actual.length ^ expected.length;
  for (let i = 0; i < actual.length; i++) difference |= actual[i] ^ (expected[i] || 0);
  return difference === 0;
}

async function savePassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePassword(password, salt, PASSWORD_ITERATIONS);
  await chrome.storage.local.set({ [PASSWORD_KEY]: { salt: bytesToHex(salt), hash: bytesToHex(hash), iterations: PASSWORD_ITERATIONS } });
}
