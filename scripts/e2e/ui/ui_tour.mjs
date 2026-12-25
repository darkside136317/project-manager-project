// M13 visual tour: the main screens on a computer (1366 px, compact) and on a phone (390 px, comfortable), in the light
// and the dark theme. It only reads: run it before and after a change to the look and compare the pictures.
//
//   cd scripts/e2e/ui && npm ci && node ui_tour.mjs [base_url]
//
// Same conventions as forms_flow.mjs (reads docker/.env, never prints the password). Needs the demo data
// (bootstrap --seed-demo). Pictures: out/ui/<theme>-<desktop|phone>/NN-<screen>.png. Fails when a screen scrolls
// sideways on the phone, or the page logs an error.
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out", "ui");
const env = Object.fromEntries(readFileSync(join(HERE, "../../..", process.env.PM_ENV_FILE || "docker/.env"), "utf8").split(/\r?\n/)
  .filter((line) => line.includes("=") && !line.trimStart().startsWith("#"))
  .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1)]));
const BASE = (process.argv[2] || `http://localhost:${env.HTTP_PUBLISH_PORT || 8890}`).replace(/\/$/, "");
const API = "project_manager.project_manager.api";
const FACTORY = "Nhà xưởng Tân Uyên – Bình Dương";
const HOUSE = "Nhà phố anh Minh – Quận 7";

let failures = 0;
const problems = [];
function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : ` — ${detail}`}`);
  if (!ok) failures += 1;
}

function watch(page) {
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() !== "error" || /Failed to load resource|WebSocket|net::/.test(text)) return;
    problems.push(`console: ${text}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && response.status() !== 417) problems.push(`${response.status()} ${response.url()}`);
  });
}

async function projectIds(page) {
  const rows = await page.evaluate(async (url) => {
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    return (await response.json()).message.rows;
  }, `/api/method/${API}.alerts.portfolio`);
  const id = (title) => rows.find((row) => row.project_name === title)?.name;
  return { factory: id(FACTORY), house: id(HOUSE) };
}

const screens = (ids) => [
  ["mau-giao-dien", "/pm/_mau-giao-dien", "Mẫu giao diện"],
  ["tong-quan", "/pm", "Tổng quan"],
  ["cho-duyet", "/pm/cho-duyet", "Chờ tôi duyệt"],
  ["danh-muc-du-an", "/pm/danh-muc-du-an", "Danh mục dự án"],
  ["du-an", "/pm/du-an", "Dự án"],
  ["du-an-tong-quan", `/pm/du-an/${encodeURIComponent(ids.factory)}/tong-quan`, FACTORY],
  ["du-an-ngan-sach", `/pm/du-an/${encodeURIComponent(ids.house)}/ngan-sach`, HOUSE],
  ["du-an-gantt", `/pm/du-an/${encodeURIComponent(ids.house)}/gantt`, HOUSE],
  ["canh-bao", "/pm/canh-bao", "Cảnh báo"],
  ["viec-cua-toi", "/pm/viec-cua-toi", "Việc của tôi"],
  ["luu-tru", "/pm/luu-tru", "Lưu trữ hồ sơ"],
  ["bao-cao", "/pm/bao-cao", "Báo cáo"],
  ["nguoi-dung", "/pm/quan-tri/nguoi-dung", "Người dùng"],
];

async function tour(browser, theme, device) {
  const phone = device === "phone";
  const context = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "vi-VN" }
    : { viewport: { width: 1366, height: 860 }, locale: "vi-VN" });
  await context.addInitScript((value) => { localStorage.setItem("pm-theme", value); localStorage.removeItem("pm-density"); }, theme);
  const login = await context.request.post(`${BASE}/api/method/login`, { form: { usr: "Administrator", pwd: env.ADMIN_PASSWORD || "" } });
  check(`${theme}/${device}: đăng nhập quản trị`, login.ok(), String(login.status()));
  const page = await context.newPage();
  watch(page);
  await page.goto(`${BASE}/pm`);
  const ids = await projectIds(page);
  check(`${theme}/${device}: có dữ liệu demo`, Boolean(ids.factory && ids.house), JSON.stringify(ids));
  const folder = join(OUT, `${theme}-${device}`);
  mkdirSync(folder, { recursive: true });
  for (const [index, [name, path, heading]] of screens(ids).entries()) {
    await page.goto(`${BASE}${path}`);
    await page.getByRole("heading", { name: heading, exact: true }).first().waitFor({ timeout: 20000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(400);
    const attrs = await page.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.density]);
    check(`${theme}/${device} ${name}: giao diện ${attrs.join(", ")}`, attrs[0] === theme && attrs[1] === (phone ? "comfortable" : "compact"), attrs.join(","));
    if (phone) {
      const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      check(`${theme}/${device} ${name}: không cuộn ngang`, scroll <= client, `${scroll} > ${client}`);
    }
    await page.screenshot({ path: join(folder, `${String(index + 1).padStart(2, "0")}-${name}.png`), fullPage: true });
  }
  await context.close();
}

if (existsSync(OUT)) rmSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || "msedge" });
try {
  for (const theme of ["light", "dark"]) for (const device of ["desktop", "phone"]) await tour(browser, theme, device);
} finally {
  await browser.close();
}
const unique = [...new Set(problems)];
check("không có lỗi trên trang", unique.length === 0, unique.slice(0, 8).join(" | "));
console.log(failures ? `\n${failures} kiểm tra không đạt` : "\nĐạt hết");
process.exit(failures ? 1 : 0);
