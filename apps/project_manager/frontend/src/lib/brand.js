// The company's brand in the browser (decision D22). The server puts it in the page (www/pm.html: <style id="pm-brand">,
// theme-color, icons) and in the boot data; this module keeps it reactive so the shell follows a change saved in the
// settings, and previews a colour before it is saved.
//
// palette() and css() are the same arithmetic as services/branding.py: keep the two in step (tests/brand.test.js and
// tests/test_branding.py check the same colours).
import { reactive } from "vue";
import { boot } from "./boot.js";
import { contrast, parseHex } from "./color.js";

export const DEFAULT_PRIMARY = "#1d4ed8";
const WHITE = "#ffffff";
const BLACK = "#000000";
const DARK_SURFACE = "#111a2b";
const DARK_BACKGROUND = "#0b1220";
const DARK_INK = "#0b1220";
const AA = 4.5;
const SOFT = 0.92;
const DARK_SOFT = 0.8;

export const validHex = (value) => /^#[0-9a-f]{6}$/i.test(String(value || ""));

const toHex = (rgb) => "#" + rgb.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0")).join("");

/** `a` moved towards `b` by `amount` (0 = a, 1 = b), channel by channel. */
export function mix(a, b, amount) {
  const [x, y] = [parseHex(a), parseHex(b)];
  return toHex(x.map((c, i) => c + (y[i] - c) * amount));
}

function shift(colour, towards, ok) {
  for (let step = 0; step < 26; step += 1) {
    const shade = mix(colour, towards, step * 0.04);
    if (ok(shade)) return shade;
  }
  return towards;
}

/**
 * Token values for one brand colour in the light and dark theme; `adjusted`: it had to change. Light theme: darkened
 * until it reads under white text and on its own soft tint; dark theme: lightened until it reads on the dark surfaces
 * and on its own dark tint.
 */
export function palette(input) {
  const colour = input.toLowerCase();
  const primary = shift(colour, BLACK, (c) => contrast(WHITE, c) >= AA && contrast(c, mix(c, WHITE, SOFT)) >= AA);
  const dark = shift(colour, WHITE, (c) =>
    Math.min(contrast(c, DARK_SURFACE), contrast(c, DARK_BACKGROUND), contrast(c, mix(c, DARK_SURFACE, DARK_SOFT))) >= AA);
  return {
    light: { primary, hover: mix(primary, BLACK, 0.15), soft: mix(primary, WHITE, SOFT), on: WHITE },
    dark: { primary: dark, hover: mix(dark, WHITE, 0.2), soft: mix(dark, DARK_SURFACE, DARK_SOFT), on: DARK_INK },
    adjusted: primary !== colour,
  };
}

/** The CSS that puts a brand over the default tokens ("" for the defaults). */
export function css(colour, accent) {
  const rules = [];
  if (validHex(colour)) {
    const { light, dark } = palette(colour);
    rules.push(`:root{--pm-primary:${light.primary};--pm-primary-hover:${light.hover};` +
      `--pm-primary-soft:${light.soft};--pm-on-primary:${light.on};--pm-focus:${light.primary}}`);
    rules.push(`html[data-theme="dark"]{--pm-primary:${dark.primary};--pm-primary-hover:${dark.hover};` +
      `--pm-primary-soft:${dark.soft};--pm-on-primary:${dark.on};--pm-focus:${dark.primary}}`);
  }
  if (validHex(accent)) {
    const value = accent.toLowerCase();
    rules.push(`:root{--pm-accent:${value};--pm-accent-soft:${mix(value, WHITE, 0.9)}}`);
  }
  return rules.join("");
}

const fallback = {
  name: boot.company || "Quản lý dự án", short: "", short_custom: false, logo: "", logo_dark: "", color: DEFAULT_PRIMARY,
  custom_color: false, accent: "", css: "", icons: {},
};

/** The brand the shell shows (boot data first, then whatever applyBrand() is given). */
export const brand = reactive({ ...fallback, ...(boot.brand || {}) });

function styleElement(doc) {
  let element = doc.getElementById("pm-brand");
  if (!element) {
    element = doc.createElement("style");
    element.id = "pm-brand";
    doc.head.appendChild(element);
  }
  return element;
}

function paint(text, colour, doc) {
  styleElement(doc).textContent = text;
  const meta = doc.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", colour);
}

/** Show a brand the server returned (after saving the settings) without reloading the page. */
export function applyBrand(value, doc = document) {
  Object.assign(brand, value);
  paint(brand.css || "", brand.color || DEFAULT_PRIMARY, doc);
}

/** Show colours before they are saved; endPreview() puts the saved brand back. */
export function previewBrand(colour, accent, doc = document) {
  const value = validHex(colour) ? palette(colour).light.primary : DEFAULT_PRIMARY;
  paint(css(colour, accent), value, doc);
}

export function endPreview(doc = document) {
  paint(brand.css || "", brand.color || DEFAULT_PRIMARY, doc);
}

/** The logo for the current theme ("" without one). */
export const logoFor = (theme) => (theme === "dark" && brand.logo_dark) || brand.logo || "";

// words that open most company names and say nothing about which company it is
const LEGAL = new Set(["tổng", "công", "ty", "tập", "đoàn", "cổ", "phần", "tnhh", "mtv", "một", "thành", "viên", "cp",
  "doanh", "nghiệp", "tư", "nhân", "dntn", "hợp", "tác", "xã", "htx", "jsc", "co.,", "ltd", "ltd."]);

/** Two letters for the logo square: from the short name the administrator set (`short_custom`), else from the name
 *  without its legal opening ("Công ty Cổ phần Hoa Sen" → "HS"). */
export function monogram(value = brand) {
  const short = String(value.short || "").trim();
  const source = value.short_custom && short ? short : String(value.name || "").trim();
  const words = source.split(/\s+/).filter(Boolean);
  const start = words.findIndex((word) => !LEGAL.has(word.toLocaleLowerCase("vi")));
  const rest = words.slice(Math.max(start, 0)); // only legal words: keep them all
  const letters = rest.length > 1 ? rest[0][0] + rest[rest.length - 1][0] : (rest[0] || "?").slice(0, 2);
  return letters.toLocaleUpperCase("vi");
}
