import { readFileSync } from "node:fs";
import { resolve as joinPath } from "node:path";
import { describe, expect, it } from "vitest";
import { palette } from "../src/lib/brand.js";
import { contrast, parseHex } from "../src/lib/color.js";
import { applyDensity, defaultDensity, density, initPrefs, theme, toggleDensity } from "../src/lib/prefs.js";

// (paths from the frontend folder, where `npm test` runs)
// The design tokens (src/styles/tokens.css) must keep every text colour readable (WCAG AA) on the surfaces it is
// used on, in the light theme, the dark theme and both densities.
const css = readFileSync(joinPath(process.cwd(), "src/styles/tokens.css"), "utf-8").replace(/\/\*[\s\S]*?\*\//g, "");

function block(selector) {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no block ${selector}`);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--pm-([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const light = block(":root");
const themes = { light, dark: { ...light, ...block('html[data-theme="dark"]') } };

function resolve(tokens, name) {
  let value = tokens[name];
  for (let i = 0; i < 5 && value?.startsWith("var("); i += 1) value = tokens[value.slice("var(--pm-".length, -1)];
  return value;
}

const TEXT_ON = [
  [["ink", "ink-soft", "muted"], ["surface", "surface-muted", "background"]],
  [["primary", "success", "warning", "danger", "info"], ["surface"]],
  [["sidebar-ink", "sidebar-muted"], ["sidebar-bg"]],
  [["sidebar-active-ink"], ["sidebar-active-bg"]],
];
const PAIRS = [
  ["primary", "primary-soft"], ["success", "success-soft"], ["warning", "warning-soft"], ["danger", "danger-soft"],
  ["info", "info-soft"], ["on-primary", "primary"], ["on-danger", "danger"], ["ink", "sidebar-hover"],
];

describe("design tokens", () => {
  for (const [name, tokens] of Object.entries(themes)) {
    describe(`${name} theme`, () => {
      const pairs = [...TEXT_ON.flatMap(([texts, grounds]) => texts.flatMap((t) => grounds.map((g) => [t, g]))), ...PAIRS];

      it.each(pairs)("%s on %s reaches 4.5:1", (text, ground) => {
        const [fg, bg] = [resolve(tokens, text), resolve(tokens, ground)];
        expect(parseHex(fg), `${text} = ${fg}`).not.toBeNull();
        expect(parseHex(bg), `${ground} = ${bg}`).not.toBeNull();
        expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
      });

      it.each(["chart-actual", "chart-plan", "chart-critical", "chart-forecast", "chart-today", "chart-group"])(
        "draws %s at 3:1 or more on the surfaces (WCAG 1.4.11)", (series) => {
          const colour = resolve(tokens, series);
          expect(parseHex(colour), `${series} = ${colour}`).not.toBeNull();
          for (const ground of ["surface", "surface-muted"]) { // charts sit on cards
            expect(contrast(colour, resolve(tokens, ground)), `${series} on ${ground}`).toBeGreaterThanOrEqual(3);
          }
        });

      it("keeps the plan apart from the work done and the critical path", () => {
        const plan = resolve(tokens, "chart-plan");
        expect(plan).not.toBe(resolve(tokens, "chart-actual"));
        expect(plan).not.toBe(resolve(tokens, "chart-critical"));
      });

      it("keeps placeholders and borders visible (3:1 and more than the background)", () => {
        expect(contrast(resolve(tokens, "subtle"), resolve(tokens, "surface"))).toBeGreaterThanOrEqual(3);
        expect(contrast(resolve(tokens, "border-strong"), resolve(tokens, "surface"))).toBeGreaterThan(1.2);
      });
    });
  }

  it("has a value for every token the Tailwind config reads", () => {
    const config = readFileSync(joinPath(process.cwd(), "tailwind.config.js"), "utf-8");
    const used = [...config.matchAll(/token\("([a-z0-9-]+)"\)/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(20);
    for (const name of used) expect(light[name], name).toBeTruthy();
  });

  it("gives both densities their sizes", () => {
    const compact = block('html[data-density="compact"]');
    for (const name of ["control-h", "cell-py", "cell-px", "card-p"]) {
      expect(light[name], name).toMatch(/px$/);
      expect(parseInt(compact[name], 10)).toBeLessThan(parseInt(light[name], 10));
    }
  });
});

// The same checks with a company's colour over the defaults (M13 U7): the server and lib/brand.js put palette() into
// --pm-primary, -hover, -soft and -on-primary; everything that follows the brand (active sidebar item, focus ring,
// chart "work done") must stay readable whatever colour a company picks.
const BRANDS = ["#1d4ed8", "#0f766e", "#facc15", "#dc2626", "#7c3aed", "#f5f5f5", "#111111", "#22c55e", "#0ea5e9", "#ff69b4"];

describe("design tokens under a company colour", () => {
  for (const colour of BRANDS) {
    const { light: l, dark: d } = palette(colour);
    const branded = {
      light: { ...themes.light, primary: l.primary, "primary-hover": l.hover, "primary-soft": l.soft, "on-primary": l.on, focus: l.primary },
      dark: { ...themes.dark, primary: d.primary, "primary-hover": d.hover, "primary-soft": d.soft, "on-primary": d.on, focus: d.primary },
    };
    for (const [name, tokens] of Object.entries(branded)) {
      it(`${colour}, ${name} theme: text pairs 4.5:1, focus ring and chart 3:1`, () => {
        const pairs = [...TEXT_ON.flatMap(([texts, grounds]) => texts.flatMap((t) => grounds.map((g) => [t, g]))), ...PAIRS];
        for (const [text, ground] of pairs) {
          expect(contrast(resolve(tokens, text), resolve(tokens, ground)), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
        for (const ground of ["surface", "background"]) {
          expect(contrast(resolve(tokens, "focus"), resolve(tokens, ground)), `focus on ${ground}`).toBeGreaterThanOrEqual(3);
        }
        for (const ground of ["surface", "surface-muted"]) {
          expect(contrast(resolve(tokens, "chart-actual"), resolve(tokens, ground)), `chart-actual on ${ground}`).toBeGreaterThanOrEqual(3);
        }
        expect(resolve(tokens, "chart-actual")).not.toBe(resolve(tokens, "chart-critical"));
      });
    }
  }
});

describe("contrast", () => {
  it("follows WCAG", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#fff", "#fff")).toBeCloseTo(1, 5);
    expect(contrast("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });

  it("refuses what is not a colour", () => {
    expect(parseHex("red")).toBeNull();
    expect(() => contrast("red", "#fff")).toThrow();
  });
});

describe("display preferences", () => {
  const media = (wide) => (query) => ({ matches: query.includes("min-width") ? wide : false });

  it("is compact on a wide screen and comfortable on a phone unless the user chose", () => {
    localStorage.clear();
    window.matchMedia = media(true);
    expect(defaultDensity()).toBe("compact");
    window.matchMedia = media(false);
    initPrefs();
    expect(density.value).toBe("comfortable");
    expect(document.documentElement.getAttribute("data-density")).toBe("comfortable");
    expect(localStorage.getItem("pm-density")).toBeNull();  // the default is not remembered as a choice
    expect(theme.value).toBe("light");
  });

  it("remembers the density the user picked", () => {
    localStorage.clear();
    window.matchMedia = media(false);
    applyDensity("comfortable");
    toggleDensity();
    expect(density.value).toBe("compact");
    expect(localStorage.getItem("pm-density")).toBe("compact");
    initPrefs();
    expect(document.documentElement.getAttribute("data-density")).toBe("compact");
  });
});
