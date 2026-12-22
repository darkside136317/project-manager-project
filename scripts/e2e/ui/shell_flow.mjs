// M13 U3: the app's frame, end to end, as the administrator on the demo data (the factory and the town house).
//   A project page has a compact header, a breadcrumb in the top bar and its tabs in groups (a group opens the tab
//   last used in it, arrow keys move along a row, the rows stay in view while scrolling); a project pinned from its
//   header shows in the sidebar, also after a reload (kept on the server); a project opened lately shows under
//   "Gần đây"; Ctrl K lists the pinned and recent ones and finds a project typed without accents; the sidebar folds to
//   icons and stays folded; the dark theme is in the account menu; on a phone the tabs are one list and nothing
//   scrolls sideways. At the end the pins are put back as they were.
//
//   cd scripts/e2e/ui && npm ci && node shell_flow.mjs [base_url]
//
// Same conventions as forms_flow.mjs (reads docker/.env, never prints the password). Pictures: out/shell/.
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out", "shell");
const env = Object.fromEntries(readFileSync(join(HERE, "../../..", process.env.PM_ENV_FILE || "docker/.env"), "utf8").split(/\r?\n/)
  .filter((line) => line.includes("=") && !line.trimStart().startsWith("#"))
  .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1)]));
const BASE = (process.argv[2] || `http://localhost:${env.HTTP_PUBLISH_PORT || 8890}`).replace(/\/$/, "");
const API = "project_manager.project_manager.api";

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
}

async function call(page, method, args = {}, post = false) {
  return page.evaluate(async ({ method, args, post }) => {
    const options = { method: post ? "POST" : "GET", headers: { "X-Frappe-CSRF-Token": window.__PM_BOOT__.csrf_token, "Content-Type": "application/json", Accept: "application/json" } };
    let url = `/api/method/${method}`;
    if (post) options.body = JSON.stringify(args);
    else url += `?${new URLSearchParams(Object.entries(args).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]))}`;
    const response = await fetch(url, options);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(`${method}: ${response.status} ${body.exception || body._server_messages || ""}`);
    return body.message;
  }, { method, args, post });
}

const crumbs = (page) => page.getByRole("navigation", { name: "Vị trí" }).innerText();
const sections = (page) => page.getByRole("navigation", { name: "Các mục của dự án" });
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

async function project(page, code) {
  const data = await call(page, `${API}.projects.list_projects`, { search: code, limit: 5 });
  return data.rows.find((row) => row.pm_code === code);
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || "msedge" });
const context = await browser.newContext({ viewport: { width: 1366, height: 860 }, locale: "vi-VN" });
await context.addInitScript(() => { if (!localStorage.getItem("pm-theme")) localStorage.setItem("pm-theme", "light"); });
const login = await context.request.post(`${BASE}/api/method/login`, { form: { usr: "Administrator", pwd: env.ADMIN_PASSWORD || "" } });
check("đăng nhập quản trị", login.ok(), String(login.status()));
const page = await context.newPage();
watch(page);
await page.goto(`${BASE}/pm`);
const originalPins = (await call(page, `${API}.projects.pins`)).map((row) => row.name);
const factory = await project(page, "DEMO-XD01");
const house = await project(page, "DEMO-NP01");
check("có dữ liệu mẫu (nhà xưởng, nhà phố)", Boolean(factory && house), "chạy setup.demo.up của lõi và lớp xây dựng trước");
if (!factory || !house) process.exit(1);
for (const name of originalPins) await call(page, `${API}.projects.set_pin`, { project: name, pinned: 0 }, true);
const url = (row, tab) => `${BASE}/pm/du-an/${encodeURIComponent(row.name)}/${tab}`;

try {
  // 1. header, breadcrumb, groups
  await page.goto(url(factory, "tong-quan"));
  await page.locator("[data-project-header] h1").waitFor({ timeout: 20000 });
  await page.waitForTimeout(500);
  const trail = await crumbs(page);
  check("breadcrumb: Dự án › tên dự án", trail.includes("Dự án") && trail.includes(factory.project_name), trail);
  check("đầu trang có thanh tiến độ", await page.getByRole("progressbar", { name: "Tiến độ dự án" }).isVisible());
  const groups = await page.locator("[data-tab-group]").allInnerTexts();
  check("tab xếp theo nhóm", ["Tổng quan", "Kế hoạch", "Hiện trường", "Kiểm soát", "Nhân sự", "Hồ sơ", "Trao đổi"]
    .every((label) => groups.some((text) => text.trim() === label)), groups.join(" | "));
  await page.screenshot({ path: join(OUT, "01-du-an-tong-quan.png") });

  await sections(page).getByRole("link", { name: "Kế hoạch" }).click();
  await page.waitForURL(/\/cong-viec$/);
  const plan = await sections(page).innerText();
  check("nhóm Kế hoạch: Công việc, BOQ, Gantt, Kanban, Lịch, Baseline",
    ["Công việc", "BOQ", "Gantt", "Kanban", "Lịch", "Baseline"].every((label) => plan.includes(label)), plan);
  await sections(page).getByRole("link", { name: "Gantt" }).click();
  await page.waitForURL(/\/gantt$/);
  check("breadcrumb theo tab", (await crumbs(page)).trim().endsWith("Gantt"), await crumbs(page));
  await page.screenshot({ path: join(OUT, "02-nhom-ke-hoach.png") });
  await sections(page).getByRole("link", { name: "Hồ sơ" }).click();
  await page.waitForURL(/\/tai-lieu$/);
  await sections(page).getByRole("link", { name: "Kế hoạch" }).click();
  await page.waitForURL(/\/gantt$/);
  check("bấm nhóm mở lại tab dùng gần nhất", page.url().endsWith("/gantt"), page.url());
  await sections(page).getByRole("link", { name: "Hiện trường" }).click();
  await page.waitForURL(/\/nhat-ky$/);
  const field = await sections(page).innerText();
  check("nhóm Hiện trường: Nhật ký, Vật tư, Máy, Chấm công, Nghiệm thu",
    ["Nhật ký", "Vật tư", "Máy", "Chấm công", "Nghiệm thu"].every((label) => field.includes(label)), field);

  await page.locator("[data-tab-group]").first().focus();
  await page.keyboard.press("ArrowRight");
  check("phím mũi tên đi giữa các nhóm", (await page.evaluate(() => document.activeElement?.textContent?.trim())) === "Kế hoạch",
    await page.evaluate(() => document.activeElement?.textContent?.trim()));

  await page.goto(url(factory, "cong-viec"));
  await page.locator("[data-project-header] h1").waitFor();
  await page.waitForTimeout(800);
  // a tall page whatever the demo holds, then scroll well past the header
  await page.evaluate(() => { const pad = document.createElement("div"); pad.style.height = "3000px"; document.querySelector("main").append(pad); });
  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.waitForTimeout(400);
  const top = await sections(page).evaluate((element) => Math.round(element.getBoundingClientRect().top));
  check("các mục dính dưới thanh trên khi cuộn", top >= 50 && top <= 60, String(top));

  // 2. pin from the header; the sidebar shows it, also after a reload
  await page.goto(url(factory, "tong-quan"));
  await page.getByRole("button", { name: "Ghim", exact: true }).click();
  await page.getByRole("button", { name: "Bỏ ghim" }).waitFor();
  check("nút ghim đổi trạng thái", (await page.getByRole("button", { name: "Bỏ ghim" }).getAttribute("aria-pressed")) === "true");
  check("thanh bên có dự án ghim", (await page.locator("[data-nav-pinned]").innerText()).includes(factory.project_name));
  await page.reload();
  await page.locator("[data-nav-pinned]").waitFor({ timeout: 20000 });
  check("dự án ghim còn sau khi tải lại (lưu ở server)", (await page.locator("[data-nav-pinned]").innerText()).includes(factory.project_name));

  // 3. recently opened
  await page.goto(url(house, "tong-quan"));
  await page.locator("[data-project-header] h1").waitFor();
  await page.goto(`${BASE}/pm`);
  await page.locator("[data-nav-recent]").waitFor({ timeout: 20000 });
  check("mục Gần đây có dự án vừa mở", (await page.locator("[data-nav-recent]").innerText()).includes(house.project_name));
  check("dự án đã ghim không lặp ở Gần đây", !(await page.locator("[data-nav-recent]").innerText()).includes(factory.project_name));

  // 4. Ctrl K
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Tìm nhanh" });
  await palette.waitFor();
  const listed = await palette.innerText();
  check("Ctrl K: dự án ghim và gần đây", listed.includes("Dự án ghim") && listed.includes(factory.project_name) && listed.includes(house.project_name), listed);
  await palette.getByRole("combobox", { name: "Tìm nhanh" }).fill("nha pho");
  await page.waitForTimeout(800);
  const typed = await palette.innerText();
  check("Ctrl K: gõ không dấu vẫn tìm ra dự án", typed.includes(house.project_name), typed);
  const listedTimes = await palette.getByRole("option", { name: new RegExp(house.project_name) }).count();
  check("Ctrl K: mỗi dự án chỉ hiện một lần", listedTimes === 1, String(listedTimes));
  await page.screenshot({ path: join(OUT, "03-ctrl-k.png") });
  await page.keyboard.press("Enter");
  await page.waitForURL(new RegExp(`/du-an/${encodeURIComponent(house.name)}$`));
  check("Ctrl K: Enter mở dự án", true);

  // 5. the sidebar folds to icons and stays folded
  await page.getByRole("button", { name: "Thu gọn thanh bên" }).click();
  await page.waitForTimeout(400); // the sidebar narrows in 200 ms
  const width = await page.locator("aside.sidebar").evaluate((element) => Math.round(element.getBoundingClientRect().width));
  check("thanh bên thu gọn còn 72 px", width === 72, String(width));
  await page.reload();
  await page.getByRole("button", { name: "Mở rộng thanh bên" }).waitFor({ timeout: 20000 });
  check("thanh bên vẫn thu gọn sau khi tải lại", true);
  check("thu gọn vẫn đi được: liên kết Việc của tôi", await page.getByRole("link", { name: "Việc của tôi" }).first().isVisible());
  await page.screenshot({ path: join(OUT, "04-thanh-ben-thu-gon.png") });
  await page.getByRole("button", { name: "Mở rộng thanh bên" }).click();
  await page.getByRole("button", { name: "Thu gọn thanh bên" }).waitFor();

  // 6. the dark theme lives in the account menu
  await page.getByRole("button", { name: /^Tài khoản:/ }).click();
  await page.getByRole("menuitemcheckbox", { name: "Giao diện tối" }).click();
  check("giao diện tối từ menu tài khoản", (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark");
  await page.goto(url(factory, "tong-quan"));
  await page.locator("[data-project-header] h1").waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(OUT, "05-toi.png") });
  await page.getByRole("button", { name: /^Tài khoản:/ }).click();
  await page.getByRole("menuitemcheckbox", { name: "Giao diện tối" }).click();
  check("trở lại giao diện sáng", (await page.evaluate(() => document.documentElement.dataset.theme)) === "light");

  // 7. a phone: one list of sections, only the last crumb, no sideways scroll
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "vi-VN", isMobile: true, hasTouch: true,
    storageState: await context.storageState() });
  const small = await phone.newPage();
  watch(small);
  await small.goto(url(factory, "tong-quan"));
  await small.locator("[data-project-header] h1").waitFor({ timeout: 20000 });
  const select = small.getByRole("combobox", { name: "Mục" });
  check("điện thoại: các mục là một danh sách", await select.isVisible());
  await select.selectOption("vat-tu");
  await small.waitForURL(/\/vat-tu$/);
  check("điện thoại: chọn mục thì mở tab", small.url().endsWith("/vat-tu"));
  await small.waitForTimeout(800);
  check("điện thoại: không cuộn ngang", await noSideScroll(small));
  const visibleCrumbs = await small.getByRole("navigation", { name: "Vị trí" }).locator("li:visible").count();
  check("điện thoại: breadcrumb chỉ còn mục cuối", visibleCrumbs === 1, String(visibleCrumbs));
  await small.screenshot({ path: join(OUT, "06-dien-thoai.png") });
  await phone.close();
} finally {
  const now = (await call(page, `${API}.projects.pins`)).map((row) => row.name);
  for (const name of now) await call(page, `${API}.projects.set_pin`, { project: name, pinned: 0 }, true);
  for (const name of originalPins) await call(page, `${API}.projects.set_pin`, { project: name, pinned: 1 }, true);
  console.log("Đã trả lại các dự án ghim ban đầu");
}

check("không có lỗi trên trang", problems.length === 0, problems.slice(0, 5).join(" | "));
await browser.close();
console.log(failures ? `\n${failures} kiểm tra không đạt` : "\nĐạt hết");
process.exit(failures ? 1 : 0);
