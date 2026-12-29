import { createRouter, createWebHistory } from "vue-router";
import { boot } from "./lib/boot.js";
import { pageCrumbs, pageTitle } from "./lib/page.js";
import { toast } from "./lib/toast.js";
import AlertsPage from "./pages/AlertsPage.vue";
import ApprovalsPage from "./pages/ApprovalsPage.vue";
import DashboardHome from "./pages/DashboardHome.vue";
import ForbiddenPage from "./pages/ForbiddenPage.vue";
import FormSubmissionPage from "./pages/FormSubmissionPage.vue";
import MasterPage from "./pages/MasterPage.vue";
import MyTasksPage from "./pages/MyTasksPage.vue";
import NotFound from "./pages/NotFound.vue";
import OutboxPage from "./pages/OutboxPage.vue";
import ProjectPage from "./pages/ProjectPage.vue";
import ProjectsPage from "./pages/ProjectsPage.vue";
import TaskPage from "./pages/TaskPage.vue";
import { moduleRoutes } from "./modules.js";

// Pages most people open now and then (administration, reports, form templates, the people and portfolio overviews)
// load when first opened, so the first screen loads less (M13 U7). Field screens stay in the main bundle: they must
// open offline, and the service worker only keeps a chunk once it has been loaded.
const page = {
  FormTemplatePage: () => import("./pages/FormTemplatePage.vue"),
  FormTemplatesPage: () => import("./pages/FormTemplatesPage.vue"),
  LogsPage: () => import("./pages/LogsPage.vue"),
  MonitorPage: () => import("./pages/MonitorPage.vue"),
  PerformancePage: () => import("./pages/PerformancePage.vue"),
  PortfolioPage: () => import("./pages/PortfolioPage.vue"),
  ReportPage: () => import("./pages/ReportPage.vue"),
  ReportsHub: () => import("./pages/ReportsHub.vue"),
  RolesPage: () => import("./pages/RolesPage.vue"),
  UsersPage: () => import("./pages/UsersPage.vue"),
  WorkloadPage: () => import("./pages/WorkloadPage.vue"),
};

// Frappe serves this app for /pm and every /pm/... path (hooks.website_route_rules).
export const routes = [
  { path: "/", name: "home", component: DashboardHome, meta: { title: "Tổng quan" } },
  { path: "/viec-cua-toi", name: "my-tasks", component: MyTasksPage, meta: { title: "Việc của tôi" } },
  { path: "/canh-bao", name: "alerts", component: AlertsPage, meta: { title: "Cảnh báo" } },
  { path: "/cho-duyet", name: "approvals", component: ApprovalsPage, meta: { title: "Chờ tôi duyệt" } },
  { path: "/danh-muc-du-an", name: "portfolio", component: page.PortfolioPage, meta: { title: "Danh mục dự án" } },
  { path: "/khoi-luong-cong-viec", name: "workload", component: page.WorkloadPage, meta: { title: "Khối lượng công việc" } },
  { path: "/hieu-suat", name: "performance", component: page.PerformancePage, meta: { title: "Hiệu suất" } },
  { path: "/bao-cao", name: "reports", component: page.ReportsHub, meta: { title: "Báo cáo" } },
  { path: "/bao-cao/:slug", name: "report", component: page.ReportPage, props: true, meta: { title: "Báo cáo" } },
  { path: "/du-an", name: "projects", component: ProjectsPage, meta: { title: "Dự án" } },
  { path: "/du-an/:id/:tab?", name: "project", component: ProjectPage, meta: { title: "Dự án" } },
  { path: "/cong-viec/:id", name: "task", component: TaskPage, meta: { title: "Công việc" } },
  { path: "/hang-doi", name: "outbox", component: OutboxPage, meta: { title: "Hàng đợi gửi" } },
  { path: "/bieu-mau/:id", name: "form", component: FormSubmissionPage, meta: { title: "Biểu mẫu" } },
  { path: "/bieu-mau-mau", name: "form-templates", component: page.FormTemplatesPage, meta: { title: "Mẫu biểu mẫu" } },
  { path: "/bieu-mau-mau/:name", name: "form-template", component: page.FormTemplatePage, meta: { title: "Mẫu biểu mẫu" } },
  { path: "/danh-muc/:slug", name: "master", component: MasterPage, meta: { title: "Danh mục", sources: ["masters"] } },
  { path: "/quan-tri/nguoi-dung", name: "users", component: page.UsersPage, meta: { title: "Người dùng" } },
  { path: "/quan-tri/phan-quyen", name: "roles", component: page.RolesPage, meta: { title: "Phân quyền" } },
  { path: "/quan-tri/nhat-ky", name: "logs", component: page.LogsPage, meta: { title: "Nhật ký hệ thống" } },
  { path: "/quan-tri/giam-sat", name: "monitor", component: page.MonitorPage, meta: { title: "Giám sát hệ thống" } },
  { path: "/quan-tri/:slug", name: "admin-screen", component: MasterPage, meta: { title: "Quản trị", sources: ["admin"] } },
  // the design system on one page, for administrators (not in the sidebar); loaded only when opened
  { path: "/_mau-giao-dien", name: "style-guide", component: () => import("./pages/StyleGuidePage.vue"), meta: { title: "Mẫu giao diện", admin: true } },
  { path: "/khong-co-quyen", name: "forbidden", component: ForbiddenPage, meta: { title: "Không có quyền" } },
  ...moduleRoutes(),  // pages of the installed industry layers
  { path: "/:pathMatch(.*)*", name: "not-found", component: NotFound, meta: { title: "Không tìm thấy" } },
];

/** May the user open `path`? Administration pages only when the server put them in the sidebar (it still enforces
 * every call; this only avoids showing a page that would answer "no permission"). */
export function routeAllowed(path, nav = boot.nav, meta = {}) {
  if (meta.admin) return Boolean(boot.user?.is_admin);
  if (!path.startsWith("/quan-tri/")) return true;
  return nav.flatMap((group) => group.items).some((item) => item.route.replace(/^\/pm/, "") === path);
}

export function createAppRouter(history = createWebHistory("/pm")) {
  const router = createRouter({ history, routes, scrollBehavior: () => ({ top: 0 }) });
  router.beforeEach((to) => (routeAllowed(to.path, boot.nav, to.meta) ? true : { name: "forbidden" }));
  router.afterEach(() => {
    pageTitle.value = "";
    pageCrumbs.value = null;
  });
  router.onError((error, to) => chunkFailed(error, to));
  return router;
}

/** A page that loads on demand could not be fetched: offline, say so; online, the app was updated and the old file is
 * gone, so load the page afresh from the server (once, so a broken build cannot loop). */
export function chunkFailed(error, to, win = window) {
  if (!/dynamically imported module|Importing a module script failed|error loading dynamically/i.test(error?.message || "")) return false;
  if (!win.navigator.onLine) {
    toast("Màn hình này cần mạng để mở lần đầu. Hãy thử lại khi có mạng.", "error");
    return true;
  }
  const key = `pm-reload:${to?.fullPath || ""}`;
  if (win.sessionStorage.getItem(key)) return false;
  win.sessionStorage.setItem(key, "1");
  win.location.assign(`/pm${to?.fullPath || ""}`);
  return true;
}
