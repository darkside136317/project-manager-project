import { readFileSync } from "node:fs";
import { resolve as joinPath } from "node:path";
import { describe, expect, it } from "vitest";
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
