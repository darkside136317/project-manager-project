// What the screens remember in this browser (localStorage, as JSON). Storage may be blocked (a private window, a policy)
// or hold a value written by hand: reading falls back, writing is skipped, the screen works without remembering.

export function readStored(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function writeStored(key, value) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* works without remembering */
  }
}
