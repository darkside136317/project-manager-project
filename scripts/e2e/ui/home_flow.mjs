// M13 U5 end to end on the demos (core DEMO-NP01, construction DEMO-XD01, archive; run the demos first), in a real
// browser: the home page and the "Chờ tôi duyệt" box.
//
// The engineer sends a change request in the town house. The manager sees it on the home page (the figure, the block)
// and in "Chờ tôi duyệt" with the sidebar's count, opens it from there, approves it on the project's screen, and the
// count drops everywhere. The engineer's home on a phone shows their late work and nothing to approve; the
// administrator's shows the projects by health and the archive queue; the factory's overview folds the runs of one
// person's activity.
//
//   cd scripts/e2e/ui && npm ci && node home_flow.mjs [base_url]
//
// Same conventions as pilot_flow.mjs (reads docker/.env, never prints the password, demo people reached through the
// administrator's "impersonate", pictures in out/). It leaves a decided change request in the town house.
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out", "home");
const env = Object.fromEntries(readFileSync(join(HERE, "../../..", process.env.PM_ENV_FILE || "docker/.env"), "utf8").split(/\r?\n/)
  .filter((line) => line.includes("=") && !line.trimStart().startsWith("#"))
  .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1)]));
const BASE = (process.argv[2] || `http://localhost:${env.HTTP_PUBLISH_PORT || 8890}`).replace(/\/$/, "");
const API = "project_manager.project_manager.api";
const PEOPLE = { engineer: "demo.kysu1@pm.localhost", manager: "demo.quanly@pm.localhost" };
const STAMP = Date.now().toString(36);

let failures = 0;
const problems = [];

function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : ` — ${detail}`}`);
  if (!ok) failures += 1;
}

async function shot(page, name, fullPage = true) {
  await page.screenshot({ path: join(OUT, `${name}.png`), fullPage });
}

async function fits(page, where) {
  await page.waitForTimeout(200);
  const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  check(`${where}: không cuộn ngang`, scroll <= client, `${scroll} > ${client}`);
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

const call = (page, method, args = {}, post = true) => page.evaluate(async ({ url, args, post }) => {
  const options = { method: post ? "POST" : "GET", headers: { "X-Frappe-CSRF-Token": window.__PM_BOOT__.csrf_token, "Content-Type": "application/json", Accept: "application/json" } };
  if (post) options.body = JSON.stringify(args);
  const query = post ? "" : `?${new URLSearchParams(args)}`;
  const response = await fetch(url + query, options);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload._server_messages || payload.exception || response.status);
  return payload.message;
}, { url: `/api/method/${method}`, args, post });

async function until(test, timeout = 20000, step = 400) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await test()) return true;
    await new Promise((resolve) => setTimeout(resolve, step));
  }
  return false;
}

async function as(browser, who, phone = false) {
  const context = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "vi-VN" }
    : { viewport: { width: 1366, height: 860 }, locale: "vi-VN" });
  const login = await context.request.post(`${BASE}/api/method/login`, { form: { usr: "Administrator", pwd: env.ADMIN_PASSWORD || "" } });
  check(`đăng nhập (${who})`, login.ok(), String(login.status()));
  if (who !== "admin") {
    const switched = await context.request.post(`${BASE}/api/method/frappe.core.doctype.user.user.impersonate`,
      { form: { user: PEOPLE[who], reason: "Kiểm thử kịch bản trang chủ M13" } });
    check(`vào vai ${who}`, switched.ok(), String(switched.status()));
  }
  const page = await context.newPage();
  watch(page);
  return { context, page };
}

const number = async (locator) => Number((await locator.innerText()).replace(/\D/g, "") || 0);
const kpi = (page, key) => page.locator(`[data-kpi=${key}] .kpi-value`);
const sidebarCount = (page) => page.locator('nav a[href$="/cho-duyet"] span[aria-label$="cần xử lý"]');

async function openHome(page) {
  await page.goto(`${BASE}/pm`);
  await page.getByRole("heading", { name: "Tổng quan", exact: true, level: 1 }).waitFor();
  await page.locator("[data-home-approvals]").waitFor();
  await until(async () => (await kpi(page, "approvals").innerText()) !== "—");
}

async function engineerAsks(browser, house) {
  const { context, page } = await as(browser, "engineer");
  await page.goto(`${BASE}/pm`);
  await page.getByRole("heading", { name: "Tổng quan", exact: true, level: 1 }).waitFor();
  const change = await call(page, `${API}.control.save_change`, { project: house,
    values: { title: `Thêm đèn hắt trần phòng khách ${STAMP}`, cost_impact: 1200000 } });
  await call(page, `${API}.control.submit_change`, { name: change.name });
  check("kỹ sư gửi duyệt một phát sinh", Boolean(change.name));
  await context.close();
  return change.name;
}

async function managerDecides(browser, house) {
  const { context, page } = await as(browser, "manager");
  await openHome(page);
  const before = await number(kpi(page, "approvals"));
  check("trang chủ: thẻ Chờ tôi duyệt có số", before >= 1, String(before));
  const block = page.locator("[data-home-approvals]");
  check("trang chủ: phát sinh mới trong khối Chờ tôi duyệt", (await block.getByText(STAMP).count()) === 1);
  check("thanh bên: số Chờ tôi duyệt bằng thẻ", (await number(sidebarCount(page))) === before);
  check("trang chủ: có khối việc 7 ngày tới, dự án, hoạt động",
    (await page.locator("[data-home-week]").count()) === 1 && (await page.locator("[data-home-project]").count()) >= 1
    && (await page.locator("[data-home-activity] [data-activity-run]").count()) >= 1);
  await shot(page, "01-quan-ly-trang-chu");

  await page.locator("[data-kpi=approvals]").click();
  await page.getByRole("heading", { name: "Chờ tôi duyệt", exact: true, level: 1 }).waitFor();
  await page.locator("[data-approval]").first().waitFor();
  check("Chờ tôi duyệt: cùng tổng số với thẻ", (await page.getByText(`${before} mục đang chờ bạn quyết định`).count()) === 1);
  await page.locator("[data-approval-tab=change]").click();
  const row = page.locator("[data-approval=change]", { hasText: STAMP });
  await row.waitFor();
  check("tab Phát sinh chỉ có phát sinh", (await page.locator("[data-approval]:not([data-approval=change])").count()) === 0);
  await shot(page, "02-cho-toi-duyet");
  await row.getByRole("link", { name: /^Mở / }).click();
  await page.waitForURL(`**/pm/du-an/${encodeURIComponent(house)}/phat-sinh`);
  check("Mở dẫn tới màn hình Phát sinh của dự án", true);
  await page.locator("[data-changes]").waitFor();
  const card = page.locator("[data-change]", { hasText: STAMP });
  await card.getByRole("button", { name: "Duyệt", exact: true }).click();
  await page.getByRole("dialog", { name: "Duyệt phát sinh" }).getByRole("button", { name: "Duyệt", exact: true }).click();
  await page.getByText(/^Đã duyệt/).first().waitFor();
  check("quản lý duyệt phát sinh trên màn hình của nó", true);

  await page.goto(`${BASE}/pm/cho-duyet`);
  await page.getByRole("heading", { name: "Chờ tôi duyệt", exact: true, level: 1 }).waitFor();
  await until(async () => (await page.locator("[data-approval]").count()) > 0 || (await page.getByText("Không có gì chờ bạn duyệt").count()) > 0);
  check("Chờ tôi duyệt: phát sinh đã duyệt không còn", (await page.locator("[data-approval]", { hasText: STAMP }).count()) === 0);
  check("thanh bên: số giảm một", await until(async () => (await number(sidebarCount(page))) === before - 1),
    String(await number(sidebarCount(page))));
  await openHome(page);
  check("trang chủ: thẻ Chờ tôi duyệt giảm một", (await number(kpi(page, "approvals"))) === before - 1);
  await context.close();
}

async function engineerOnPhone(browser) {
  const { context, page } = await as(browser, "engineer", true);
  await openHome(page);
  const boxes = await page.locator("[data-kpi]").evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect()));
  check("điện thoại: 4 thẻ xếp 2×2", boxes.length === 4 && boxes[0].top === boxes[1].top && boxes[2].top > boxes[0].top
    && boxes[2].top === boxes[3].top, JSON.stringify(boxes.map((b) => [Math.round(b.left), Math.round(b.top)])));
  check("kỹ sư: không có gì chờ duyệt", (await number(kpi(page, "approvals"))) === 0);
  check("kỹ sư: việc trễ trong khối 7 ngày tới", (await page.locator("[data-week-task=late]").count()) >= 1);
  await fits(page, "trang chủ trên điện thoại");
  await shot(page, "03-ky-su-dien-thoai");
  await page.goto(`${BASE}/pm/cho-duyet`);
  await page.getByText("Không có gì chờ bạn duyệt").waitFor();
  check("kỹ sư: Chờ tôi duyệt trống", true);
  await fits(page, "Chờ tôi duyệt trên điện thoại");
  await context.close();
}

async function adminAndOverview(browser) {
  const { context, page } = await as(browser, "admin");
  await openHome(page);
  const data = await call(page, `${API}.home.home`, {}, false);
  check("lãnh đạo: tổng hợp Đỏ/Vàng/Xanh", (await page.locator("[data-home-health] li").count()) === 3);
  check("lưu trữ viên: hàng chờ lưu trữ khi có hồ sơ chờ nộp lưu",
    (await page.locator("[data-home-archive]").count()) === (data.approvals.archive ? 1 : 0));
  check("tạo nhanh: Tạo dự án", (await page.locator("[data-quick-action]", { hasText: "Tạo dự án" }).count()) === 1);
  await shot(page, "04-quan-tri-trang-chu");
  await page.locator("[data-quick-action]", { hasText: "Tạo dự án" }).click();
  await page.getByRole("dialog", { name: "Tạo dự án" }).waitFor();
  check("Tạo dự án mở thẳng form tạo", true);

  const factory = (await call(page, `${API}.projects.list_projects`, { search: "DEMO-XD01" }, false)).rows[0]?.name;
  await page.goto(`${BASE}/pm/du-an/${encodeURIComponent(factory)}/tong-quan`);
  const runs = page.locator("[data-activity-run]");
  await runs.first().waitFor();
  check("tổng quan dự án: tối đa 10 dòng hoạt động", (await runs.count()) <= 10, String(await runs.count()));
  const folded = page.locator("[data-activity-run]:not([data-count='1'])").first();
  check("tổng quan dự án: hoạt động liên tiếp được gộp", (await folded.count()) === 1);
  const toggle = folded.locator("button[aria-expanded]");
  check("dòng gộp nói còn bao nhiêu mục", /^và \d+ mục cùng loại$/.test(await toggle.innerText()));
  await toggle.click();
  check("mở dòng gộp thấy từng mục", (await toggle.getAttribute("aria-expanded")) === "true" && (await folded.locator("li").count()) >= 1);
  await shot(page, "05-tong-quan-du-an-hoat-dong");
  await context.close();
}

async function main() {
  if (existsSync(OUT)) rmSync(OUT, { recursive: true });
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || "msedge" });
  try {
    const admin = await as(browser, "admin");
    await admin.page.goto(`${BASE}/pm/du-an`);
    await admin.page.getByRole("heading", { name: "Dự án", exact: true }).waitFor();
    const house = (await call(admin.page, `${API}.projects.list_projects`, { search: "DEMO-NP01" }, false)).rows[0]?.name;
    check("có dữ liệu mẫu nhà phố", Boolean(house), "chạy demo của lõi trước");
    await admin.context.close();
    await engineerAsks(browser, house);
    await managerDecides(browser, house);
    await engineerOnPhone(browser);
    await adminAndOverview(browser);
    check("không có lỗi JavaScript", problems.length === 0, problems.join(" | ").slice(0, 700));
  } catch (error) {
    check("kịch bản chạy hết", false, String(error.message || error).slice(0, 900));
    if (problems.length) console.log(problems.join("\n").slice(0, 900));
  } finally {
    await browser.close();
  }
  console.log(`${failures} failure(s)`);
  process.exit(failures);
}

main();
