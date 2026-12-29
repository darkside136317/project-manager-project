// M13 U7 accessibility audit: every main screen through axe-core (WCAG 2.1 A and AA rules) in the light and the dark
// theme, on a computer (1366 px) and a phone (390 px), plus the computer at 200 % zoom (683 px wide). It only reads.
//
//   cd scripts/e2e/ui && npm ci && node audit.mjs [base_url]
//
// Same conventions as ui_tour.mjs (reads docker/.env, never prints the password; needs the demo data). Fails on an axe
// violation of impact "serious" or "critical", on a screen that scrolls sideways (phone, 200 %), on a keyboard focus
// that cannot be seen, or on an error in the page. Moderate and minor findings are listed, not failed.
// Report: out/audit/report.json; pictures: out/audit/<combo>/NN-<screen>.png.
// SCREENS=gantt,rui-ro or COMBOS=dark-phone narrow a run to the screens or combinations whose name contains the text.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out", "audit");
const AXE = join(HERE, "node_modules", "axe-core", "axe.min.js");
const env = Object.fromEntries(readFileSync(join(HERE, "../../..", process.env.PM_ENV_FILE || "docker/.env"), "utf8").split(/\r?\n/)
  .filter((line) => line.includes("=") && !line.trimStart().startsWith("#"))
  .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1)]));
const BASE = (process.argv[2] || `http://localhost:${env.HTTP_PUBLISH_PORT || 8890}`).replace(/\/$/, "");
const API = "project_manager.project_manager.api";
const FACTORY = "Nhà xưởng Tân Uyên – Bình Dương";
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const BLOCKING = new Set(["serious", "critical"]);
const pick = (list, filter) => (filter ? list.filter((item) => filter.split(",").some((part) => item[0].includes(part))) : list);

let failures = 0;
const problems = [];
const findings = [];
function check(name, ok, detail = "") {
  if (!ok || process.env.VERBOSE) console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : ` — ${detail}`}`);
  if (!ok) failures += 1;
  passes += ok ? 1 : 0;
}
let passes = 0;

const COMBOS = pick([
  ["light-desktop", { theme: "light", viewport: { width: 1366, height: 860 } }],
  ["dark-desktop", { theme: "dark", viewport: { width: 1366, height: 860 } }],
  ["light-phone", { theme: "light", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
  ["dark-phone", { theme: "dark", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
  // 200 % zoom of a 1366 px screen leaves 683 CSS pixels: only the layout is checked there (WCAG 1.4.4, 1.4.10)
  ["light-zoom200", { theme: "light", viewport: { width: 683, height: 430 }, layoutOnly: true }],
], process.env.COMBOS);

const TABS = ["tong-quan", "cong-viec", "boq", "gantt", "kanban", "lich", "baseline", "nhat-ky", "vat-tu", "may", "cham-cong",
  "nghiem-thu", "ngan-sach", "chi-phi", "rui-ro", "phat-sinh", "ai-lam-gi", "thanh-vien", "tai-lieu", "bieu-mau",
  "ho-so-luu-tru", "trao-doi"];

function screens(ids) {
  return pick([
    ["tong-quan", "/pm"],
    ["viec-cua-toi", "/pm/viec-cua-toi"],
    ["cho-duyet", "/pm/cho-duyet"],
    ["canh-bao", "/pm/canh-bao"],
    ["danh-muc-du-an", "/pm/danh-muc-du-an"],
    ["khoi-luong-cong-viec", "/pm/khoi-luong-cong-viec"],
    ["hieu-suat", "/pm/hieu-suat"],
    ["bao-cao", "/pm/bao-cao"],
    ["bao-cao-tien-do", "/pm/bao-cao/tien-do-du-an"],
    ["du-an", "/pm/du-an"],
    ...TABS.map((tab) => [`du-an-${tab}`, `/pm/du-an/${encodeURIComponent(ids.factory)}/${tab}`]),
    ["cong-viec", `/pm/cong-viec/${encodeURIComponent(ids.task)}`],
    ["bieu-mau-mau", "/pm/bieu-mau-mau"],
    ["hang-doi", "/pm/hang-doi"],
    ["danh-muc-doi-to", "/pm/danh-muc/doi-to"],
    ["nguoi-dung", "/pm/quan-tri/nguoi-dung"],
    ["phan-quyen", "/pm/quan-tri/phan-quyen"],
    ["nhat-ky-he-thong", "/pm/quan-tri/nhat-ky"],
    ["giam-sat", "/pm/quan-tri/giam-sat"],
    ["thiet-lap", "/pm/quan-tri/thiet-lap-he-thong"],
    ["luu-tru", "/pm/luu-tru"],
    ["luu-tru-ho-so", `/pm/luu-tru/${encodeURIComponent(ids.archiveFile)}`],
    ["mau-giao-dien", "/pm/_mau-giao-dien"],
    ["khong-ton-tai", "/pm/khong-co-trang-nay"],
  ], process.env.SCREENS);
}

function watch(page) {
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() !== "error" || /Failed to load resource|WebSocket|net::/.test(text)) return;
    problems.push(`console: ${text}`);
  });
}

async function demoIds(page) {
  return page.evaluate(async ({ api, factory }) => {
    const get = async (url) => (await (await fetch(url, { headers: { Accept: "application/json" } })).json()).message;
    const rows = (await get(`/api/method/${api}.alerts.portfolio`)).rows;
    const project = rows.find((row) => row.project_name === factory)?.name;
    const tasks = await get(`/api/method/frappe.client.get_list?doctype=Task&filters=${encodeURIComponent(JSON.stringify({ project }))}&limit_page_length=1&order_by=${encodeURIComponent("lft asc")}`);
    const files = await get(`/api/method/frappe.client.get_list?doctype=PM%20Archive%20File&limit_page_length=1`).catch(() => []);
    return { factory: project, task: tasks?.[0]?.name, archiveFile: files?.[0]?.name };
  }, { api: API, factory: FACTORY });
}

/** Wait until the screen has its data: the network is quiet and no skeleton (LoadingState) is left. */
async function settle(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForFunction(() => !document.querySelector("[data-loading]") && !document.querySelector(".spa-boot"), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);
}

/** Tab through the first stops of the page: each focused control must show a ring (outline or box-shadow). */
async function focusRings(page) {
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  const missing = [];
  for (let step = 0; step < 8; step += 1) {
    await page.keyboard.press("Tab");
    const seen = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el);
      const ring = (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== "none";
      return { ring, what: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30)}"` };
    });
    if (seen && !seen.ring) missing.push(seen.what);
  }
  return missing;
}

async function audit(browser, [combo, options]) {
  const context = await browser.newContext({ viewport: options.viewport, isMobile: options.isMobile, hasTouch: options.hasTouch, locale: "vi-VN" });
  await context.addInitScript((value) => { localStorage.setItem("pm-theme", value); localStorage.removeItem("pm-density"); }, options.theme);
  const login = await context.request.post(`${BASE}/api/method/login`, { form: { usr: "Administrator", pwd: env.ADMIN_PASSWORD || "" } });
  check(`${combo}: đăng nhập quản trị`, login.ok(), String(login.status()));
  const page = await context.newPage();
  watch(page);
  await page.goto(`${BASE}/pm`);
  const ids = await demoIds(page);
  check(`${combo}: có dữ liệu demo`, Boolean(ids.factory && ids.task && ids.archiveFile), JSON.stringify(ids));
  const folder = join(OUT, combo);
  mkdirSync(folder, { recursive: true });
  for (const [index, [name, path]] of screens(ids).entries()) {
    await page.goto(`${BASE}${path}`);
    await settle(page);
    const label = `${combo} ${name}`;
    const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    if (options.viewport.width < 1000) check(`${label}: không cuộn ngang`, scroll <= client, `${scroll} > ${client}`);
    await page.screenshot({ path: join(folder, `${String(index + 1).padStart(2, "0")}-${name}.png`), fullPage: !options.layoutOnly });
    if (options.layoutOnly) continue;
    await page.addScriptTag({ path: AXE });
    const violations = await page.evaluate(async (tags) => {
      const result = await window.axe.run(document, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations"] });
      return result.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length,
        targets: v.nodes.slice(0, 3).map((node) => `${node.target.join(" ")} ${node.any[0]?.message || ""}`.trim()) }));
    }, WCAG);
    for (const violation of violations) findings.push({ combo, screen: name, ...violation });
    const blocking = violations.filter((v) => BLOCKING.has(v.impact));
    check(`${label}: axe không có lỗi nặng`, blocking.length === 0,
      blocking.map((v) => `${v.id} (${v.impact}, ${v.nodes}): ${v.targets[0] || ""}`).join(" | "));
    if (combo === "light-desktop") {
      const missing = await focusRings(page);
      check(`${label}: thấy viền khi chọn bằng phím Tab`, missing.length === 0, missing.join(", "));
    }
  }
  await context.close();
}

if (existsSync(OUT)) rmSync(OUT, { recursive: true });
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || "msedge" });
try {
  for (const combo of COMBOS) await audit(browser, combo);
} finally {
  await browser.close();
}
const unique = [...new Set(problems)];
check("không có lỗi trên trang", unique.length === 0, unique.slice(0, 8).join(" | "));

writeFileSync(join(OUT, "report.json"), JSON.stringify(findings, null, 2));
const byRule = {};
for (const item of findings) {
  const key = `${item.impact} ${item.id}`;
  byRule[key] ??= { help: item.help, screens: new Set() };
  byRule[key].screens.add(`${item.combo}/${item.screen}`);
}
if (Object.keys(byRule).length) {
  console.log("\nPhát hiện của axe (mức, quy tắc, số màn hình):");
  for (const [key, { help, screens: where }] of Object.entries(byRule).sort()) console.log(`  ${key} — ${help} — ${where.size}: ${[...where].slice(0, 4).join(", ")}`);
}
console.log(`\n${passes} đạt, ${failures} không đạt`);
process.exit(failures ? 1 : 0);
