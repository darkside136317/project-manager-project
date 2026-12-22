import { ref } from "vue";

// Display preferences of this browser: the theme (light / dark) and the density (compact / comfortable). Both are set
// as attributes on <html> (tokens.css reads them) and remembered in localStorage.
const THEME_KEY = "pm-theme";
const DENSITY_KEY = "pm-density";
const WIDE = "(min-width: 1024px)";

export const theme = ref("light");
export const density = ref("compact");

function stored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private windows / blocked storage
  }
}

function remember(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* the page works without remembering the choice */
  }
}

const matches = (query) => Boolean(window.matchMedia && window.matchMedia(query).matches);

export function applyTheme(value) {
  theme.value = value;
  document.documentElement.setAttribute("data-theme", value);
  remember(THEME_KEY, value);
}

export const toggleTheme = () => applyTheme(theme.value === "dark" ? "light" : "dark");

/** Compact on a computer screen, comfortable on a phone, unless the user picked one. */
export const defaultDensity = () => (matches(WIDE) ? "compact" : "comfortable");

export function applyDensity(value, { save = true } = {}) {
  density.value = value;
  document.documentElement.setAttribute("data-density", value);
  if (save) remember(DENSITY_KEY, value);
}

export const toggleDensity = () => applyDensity(density.value === "compact" ? "comfortable" : "compact");

export function initPrefs() {
  const savedTheme = stored(THEME_KEY);
  applyTheme(savedTheme === "dark" || savedTheme === "light" ? savedTheme : matches("(prefers-color-scheme: dark)") ? "dark" : "light");
  const savedDensity = stored(DENSITY_KEY);
  if (savedDensity === "compact" || savedDensity === "comfortable") applyDensity(savedDensity);
  else applyDensity(defaultDensity(), { save: false });
}
