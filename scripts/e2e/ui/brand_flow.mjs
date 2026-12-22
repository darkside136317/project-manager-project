// M13 U2: the company's brand, end to end. As the administrator, on Quản trị → Thiết lập hệ thống:
//   name, colour (the page previews it before saving), logo upload → saved → the sidebar shows the logo and name,
//   the page carries the colour from the first paint (<style id="pm-brand">, theme-color), the PWA manifest and the
//   app icons follow, the sign-in page shows the logo (and Website Settings gets the name), a report prints with the company letterhead
//   (logo, address, tax id) and then with the state letterhead of Nghị định 30/2020; on a phone the screen does not
//   scroll sideways. At the end the brand settings are put back as they were.
//
//   cd scripts/e2e/ui && npm ci && node brand_flow.mjs [base_url]
//
// Same conventions as forms_flow.mjs (reads docker/.env, never prints the password). Pictures: out/brand/.
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out", "brand");
const env = Object.fromEntries(readFileSync(join(HERE, "../../..", process.env.PM_ENV_FILE || "docker/.env"), "utf8").split(/\r?\n/)
  .filter((line) => line.includes("=") && !line.trimStart().startsWith("#"))
  .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1)]));
const BASE = (process.argv[2] || `http://localhost:${env.HTTP_PUBLISH_PORT || 8890}`).replace(/\/$/, "");
const API = "project_manager.project_manager.api";
const SETTINGS = "/pm/quan-tri/thiet-lap-he-thong";
const NAME = "Công ty Cổ phần Hoa Sen (thử)";
const COLOUR = "#0f766e";
const BRAND_FIELDS = ["brand_name", "brand_short", "brand_color", "accent_color", "logo", "logo_dark", "app_icon",
  "apply_login_branding", "print_style", "parent_org", "place_name", "address", "phone", "email", "tax_id"];
// a 160 × 48 logo on a transparent background
const LOGO = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAKAAAAAwCAYAAACWqXFuAAABMUlEQVR42u3dMVLCUBSG0ReHHlcqDQNWFlbC2OhKZQVQ2TgmE/Juwk1yTgsF6jd/NDy1FAAA1qbpenB7eLlO9UIu5+/Gl0OAk4cnRAGmCE+I6/SUMb6Mr4eRA4SHBZh1baygBYRxA8y+MlZw2TZL+UCEmk+fOxkuwcx/AX9OX62PPR93PsuME2BXeH+fI0RCL8F94qt5PgIMj0mEVAdYG5EIGRxgVDwixG0Y5hVg9GpZQSwgxVtxxQFWCwgCRIAgQPwQUv4/1RJ56yT6cMLr+6fzgC0+3vaNBYTaAKNWy9EsBi9gbTzio/oSPDQi8RH2PeC9MYmP8LfifqPyOyE89L1gkeE2DE7DFDdbuXcBsx9jcszKJRjGDTDrylg/CwjTBJhtbaxf8VfyhYf/EwIAQLQbf39k5zVgYQ4AAAAASUVORK5CYII=", "base64");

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

const primary = (page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--pm-primary").trim());

async function save(page) {
  await page.getByRole("button", { name: "Lưu thiết lập" }).click();
  await page.getByText("Đã lưu thiết lập").first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(500);
}

async function letterhead(context, style) {
  const response = await context.request.get(`${BASE}/api/method/${API}.reports.print_report`, { params: { slug: "tien-do-du-an", format: "html" } });
  const html = await response.text();
  return { ok: response.ok() && html.includes(`data-letterhead="${style}"`), html };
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
const before = await call(page, `${API}.crud.get`, { doctype: "PM Settings", name: "PM Settings" });
const original = Object.fromEntries(BRAND_FIELDS.map((field) => [field, before[field] ?? null]));

try {
  // 1. name, colour (previewed at once), logo; then save
  await page.goto(`${BASE}${SETTINGS}`);
  await page.locator("[data-brand-preview]").waitFor({ timeout: 20000 });
  await page.getByRole("button", { name: "Về mặc định" }).click();
  await page.locator("#f-brand_name").fill(NAME);
  await page.locator("#f-brand_short").fill("Hoa Sen");
  await page.locator("#f-brand_color").fill(COLOUR);
  check("màu hiện ngay khi gõ, trước khi lưu", (await primary(page)) === COLOUR, await primary(page));
  await page.locator("#f-logo").setInputFiles({ name: "logo-hoa-sen.png", mimeType: "image/png", buffer: LOGO });
  await page.locator("[data-image-preview]").first().waitFor({ timeout: 20000 });
  check("logo tải lên hiện trong ô ảnh", (await page.locator("[data-image-preview]").first().getAttribute("src")).startsWith("/files/"));
  await page.locator("#f-address").fill("Số 1 Đại lộ Bình Dương, Thủ Dầu Một");
  await page.locator("#f-tax_id").fill("3700000001");
  await page.locator("#f-apply_login_branding").check();
  await page.locator("#f-print_style").selectOption("Doanh nghiệp");
  await save(page);
  check("thanh bên hiện logo", (await page.locator("[data-brand-logo]").getAttribute("src") || "").startsWith("/files/"));
  check("thanh bên hiện tên công ty", (await page.locator("[data-brand-name]").innerText()).trim() === NAME);
  await page.screenshot({ path: join(OUT, "01-thiet-lap-nhan-dien.png"), fullPage: true });

  // 2. the page carries the brand from the first paint; manifest and icons follow
  await page.goto(`${BASE}/pm`);
  const head = await page.evaluate(() => ({
    style: document.getElementById("pm-brand")?.textContent || "",
    theme: document.querySelector('meta[name="theme-color"]')?.content,
    manifest: document.querySelector('link[rel="manifest"]')?.href,
    icon: document.querySelector('link[rel="icon"]')?.href,
    title: document.title,
  }));
  check("trang mang sẵn màu thương hiệu", head.style.includes(`--pm-primary:${COLOUR}`), head.style.slice(0, 80));
  check("theme-color theo thương hiệu", head.theme === COLOUR, head.theme);
  check("tiêu đề tab theo tên công ty", head.title.endsWith(NAME), head.title);
  const manifest = await (await context.request.get(head.manifest)).json();
  check("manifest theo tên và màu", manifest.name === NAME && manifest.short_name === "Hoa Sen" && manifest.theme_color === COLOUR,
    JSON.stringify({ name: manifest.name, short: manifest.short_name, theme: manifest.theme_color }));
  const icon = await context.request.get(head.icon);
  check("biểu tượng 192 px theo thương hiệu", icon.ok() && head.icon.includes("/files/pm-icon-192-") && icon.headers()["content-type"].includes("png"),
    `${icon.status()} ${head.icon}`);
  await page.screenshot({ path: join(OUT, "02-tong-quan.png") });

  // 3. dark theme: the brand colour gets its lighter shade
  await page.evaluate(() => localStorage.setItem("pm-theme", "dark"));
  await page.reload();
  await page.locator("[data-brand-logo]").waitFor({ timeout: 20000 });
  await page.waitForTimeout(400);
  const dark = await primary(page);
  check("giao diện tối dùng bản sáng hơn của màu", dark && dark !== COLOUR, dark);
  await page.screenshot({ path: join(OUT, "03-tong-quan-toi.png") });
  await page.evaluate(() => localStorage.setItem("pm-theme", "light"));

  // 4. prints: company letterhead with the logo, then the state letterhead (NĐ 30/2020)
  const company = await letterhead(context, "company");
  check("bản in có đầu trang doanh nghiệp", company.ok, company.html.slice(0, 120));
  check("đầu trang có logo, địa chỉ, mã số thuế", ["data:image/png;base64,", "Thủ Dầu Một", "Mã số thuế: 3700000001"].every((t) => company.html.includes(t)));
  const pdf = await context.request.get(`${BASE}/api/method/${API}.reports.print_report`, { params: { slug: "tien-do-du-an", format: "pdf" } });
  check("bản in PDF", pdf.ok() && (await pdf.body()).subarray(0, 4).toString() === "%PDF", String(pdf.status()));
  await page.goto(`${BASE}${SETTINGS}`);
  await page.locator("#f-print_style").selectOption("Cơ quan nhà nước (NĐ 30/2020)");
  await page.locator("#f-parent_org").fill("UBND tỉnh Bình Dương");
  await page.locator("#f-place_name").fill("Thủ Dầu Một");
  await save(page);
  const state = await letterhead(context, "state");
  check("bản in theo thể thức NĐ 30/2020", state.ok && ["CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", "Độc lập - Tự do - Hạnh phúc", "UBND tỉnh Bình Dương", "Thủ Dầu Một, ngày"].every((t) => state.html.includes(t)));
  const print = await context.newPage();
  await print.setContent(state.html);
  await print.screenshot({ path: join(OUT, "04-ban-in-nd30.png") });
  await print.setContent(company.html);
  await print.screenshot({ path: join(OUT, "05-ban-in-doanh-nghiep.png") });
  await print.close();

  // 5. the sign-in page
  const guest = await browser.newContext({ viewport: { width: 1366, height: 860 }, locale: "vi-VN" });
  const signIn = await guest.newPage();
  await signIn.goto(`${BASE}/login`);
  const logo = await signIn.locator("img.app-logo").first().getAttribute("src");
  check("trang đăng nhập hiện logo công ty", (logo || "").startsWith("/files/"), logo);
  // Frappe 16 prints no app name on its sign-in page; the name goes to Website Settings (e-mails, other pages)
  const appName = await call(page, "frappe.client.get_single_value", { doctype: "Website Settings", field: "app_name" });
  check("tên công ty vào Website Settings", appName === NAME, appName);
  await signIn.screenshot({ path: join(OUT, "06-dang-nhap.png") });
  await guest.close();

  // 6. phone: the settings screen does not scroll sideways
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "vi-VN" });
  await phoneContext.request.post(`${BASE}/api/method/login`, { form: { usr: "Administrator", pwd: env.ADMIN_PASSWORD || "" } });
  const phone = await phoneContext.newPage();
  watch(phone);
  await phone.goto(`${BASE}${SETTINGS}`);
  await phone.locator("[data-brand-preview]").waitFor({ timeout: 20000 });
  const width = await phone.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  check("điện thoại: thiết lập không cuộn ngang", width[0] <= width[1], width.join(" > "));
  await phone.screenshot({ path: join(OUT, "07-dien-thoai.png"), fullPage: true });
  await phoneContext.close();

  // 7. back to the defaults: the monogram replaces the logo, the default blue comes back
  await page.goto(`${BASE}${SETTINGS}`);
  await page.locator("[data-brand-preview]").waitFor({ timeout: 20000 });
  await page.getByRole("button", { name: "Về mặc định" }).click();
  await save(page);
  check("về mặc định: chữ viết tắt thay logo", await page.locator("[data-brand-mark]").isVisible() && !(await page.locator("[data-brand-logo]").count()));
  check("về mặc định: màu xanh mặc định", (await primary(page)) === "#1d4ed8", await primary(page));
} finally {
  await call(page, `${API}.crud.save`, { doctype: "PM Settings", name: "PM Settings", values: original }, true)
    .then(() => console.log("Đã trả lại thiết lập thương hiệu ban đầu"))
    .catch((error) => check("trả lại thiết lập ban đầu", false, error.message));
  await browser.close();
}
const unique = [...new Set(problems)];
check("không có lỗi trên trang", unique.length === 0, unique.slice(0, 8).join(" | "));
console.log(failures ? `\n${failures} kiểm tra không đạt` : "\nĐạt hết");
process.exit(failures ? 1 : 0);
