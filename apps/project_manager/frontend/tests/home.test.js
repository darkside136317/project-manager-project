import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

vi.mock("../src/lib/api.js", () => ({
  api: { home: vi.fn(), approvals: vi.fn() },
  call: vi.fn(),
}));

import { api } from "../src/lib/api.js";
import ActivityRuns from "../src/components/ActivityRuns.vue";
import { groupRuns } from "../src/lib/activity.js";
import { APPROVALS_ROUTE, ALERTS_ROUTE, badgeOf, badges, setBadge } from "../src/lib/nav.js";
import ApprovalsPage from "../src/pages/ApprovalsPage.vue";
import DashboardHome from "../src/pages/DashboardHome.vue";
import { routes } from "../src/router.js";

beforeEach(() => {
  vi.clearAllMocks();
  badges.value = {};
});

async function mounted(component, path) {
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.push(path);
  await router.isReady();
  const wrapper = mount(component, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
}

const entry = (name, actor, type, extra = {}) => ({ name, actor, actor_name: actor.toUpperCase(), type,
  content: `${type} ${name}`, creation: `2026-12-2${name % 10} 08:00:00`, ...extra });

describe("runs of activity", () => {
  it("folds one person's entries of one kind, one after another", () => {
    const runs = groupRuns([entry(9, "vo", "Hệ thống"), entry(8, "vo", "Hệ thống"), entry(7, "vo", "Hệ thống"),
      entry(6, "le", "Trạng thái"), entry(5, "vo", "Hệ thống")]);
    expect(runs.map((r) => [r.actor, r.count])).toEqual([["vo", 3], ["le", 1], ["vo", 1]]);
    expect(runs[0].first.name).toBe(9);
  });

  it("keeps comments apart and, across projects, each project's runs", () => {
    const comments = groupRuns([entry(2, "vo", "Bình luận"), entry(1, "vo", "Bình luận")]);
    expect(comments.length).toBe(2);
    const feed = [entry(2, "vo", "Hệ thống", { project: "A" }), entry(1, "vo", "Hệ thống", { project: "B" })];
    expect(groupRuns(feed).length).toBe(1);
    expect(groupRuns(feed, { byProject: true }).length).toBe(2);
    expect(groupRuns([{ name: 1, actor: "x", activity_type: "Tệp" }])[0].type).toBe("Tệp");  // the overview's rows
  });

  it("shows a run as one line that opens, and more lines on demand", async () => {
    const entries = [entry(9, "vo", "Hệ thống"), entry(8, "vo", "Hệ thống"), entry(7, "vo", "Hệ thống"),
      entry(6, "le", "Trạng thái", { task: "T-1", task_label: "1.1 Móng" }), entry(5, "an", "Tệp")];
    const wrapper = mount(ActivityRuns, { props: { entries, step: 2 } });
    const lines = wrapper.findAll("[data-activity-run]");
    expect(lines.length).toBe(2);
    expect(lines[0].attributes("data-count")).toBe("3");
    const more = lines[0].findAll("button").find((b) => b.text() === "và 2 mục cùng loại");
    expect(more.attributes("aria-expanded")).toBe("false");
    await more.trigger("click");
    expect(lines[0].findAll("li").length).toBe(2);
    expect(more.text()).toBe("Thu gọn");
    await lines[1].find("button").trigger("click");
    expect(wrapper.emitted("task")[0]).toEqual(["T-1"]);
    await wrapper.findAll("button").find((b) => b.text() === "Xem thêm").trigger("click");
    expect(wrapper.findAll("[data-activity-run]").length).toBe(3);
    expect(wrapper.findAll("button").some((b) => b.text() === "Xem thêm")).toBe(false);
  });
});

describe("sidebar badges", () => {
  it("a fresher count replaces the start-up one", () => {
    const item = { route: APPROVALS_ROUTE, badge: 4 };
    expect(badgeOf(item)).toBe(4);
    setBadge(APPROVALS_ROUTE, 1);
    expect(badgeOf(item)).toBe(1);
    setBadge(APPROVALS_ROUTE, 0);
    expect(badgeOf(item)).toBe(0);
    expect(badgeOf({ route: "/pm/x" })).toBe(0);
  });
});

const GROUPS = [
  { type: "change", label: "Phát sinh chờ quyết định", icon: "git-pull-request", count: 2,
    items: [{ name: "PS-1", title: "Thêm cột", project: "P1", project_title: "Nhà xưởng", since: "2026-12-22 10:00:00",
      route: "/pm/du-an/P1/phat-sinh", note: "Đề nghị bởi Kỹ Sư" },
    { name: "PS-2", title: "Đổi gạch", project: "P2", project_title: "Nhà phố", since: "2026-12-20 10:00:00",
      route: "/pm/du-an/P2/phat-sinh" }] },
  { type: "form", label: "Biểu mẫu chờ duyệt", icon: "clipboard-list", count: 23,
    items: Array.from({ length: 20 }, (_, i) => ({ name: `F${i}`, title: `Phiếu ${i}`, project: "P1", project_title: "Nhà xưởng",
      since: `2026-12-${String(i + 1).padStart(2, "0")} 08:00:00`, route: `/pm/bieu-mau/F${i}` })) },
];

describe("Chờ tôi duyệt", () => {
  it("lists every kind with counts, newest first, each opening its screen", async () => {
    api.approvals.mockResolvedValue({ groups: GROUPS, total: 25 });
    const { wrapper } = await mounted(ApprovalsPage, "/cho-duyet");
    const tabs = wrapper.findAll("[role=tab]");
    expect(tabs.map((t) => t.text().replace(/\s+/g, " "))).toEqual(["Tất cả 25", "Phát sinh chờ quyết định 2", "Biểu mẫu chờ duyệt 23"]);
    const rows = wrapper.findAll("[data-approval]");
    expect(rows.length).toBe(22);
    expect(rows[0].text()).toContain("Thêm cột");
    expect(rows[0].text()).toContain("Đề nghị bởi Kỹ Sư");
    expect(rows[0].find("a").attributes("href")).toBe("/du-an/P1/phat-sinh");
    expect(wrapper.text()).toContain("còn 3 mục cũ hơn");
    expect(badges.value[APPROVALS_ROUTE]).toBe(25);
  });

  it("a tab shows one kind and lives in the address", async () => {
    api.approvals.mockResolvedValue({ groups: GROUPS, total: 25 });
    const { wrapper, router } = await mounted(ApprovalsPage, "/cho-duyet");
    await wrapper.find("[data-approval-tab=change]").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query.loai).toBe("change");
    expect(wrapper.findAll("[data-approval]").map((r) => r.attributes("data-approval"))).toEqual(["change", "change"]);
    expect(wrapper.find("[data-approval-tab=change]").attributes("aria-selected")).toBe("true");
  });

  it("says when nothing waits", async () => {
    api.approvals.mockResolvedValue({ groups: [], total: 0 });
    const { wrapper } = await mounted(ApprovalsPage, "/cho-duyet");
    expect(wrapper.find("[role=tablist]").exists()).toBe(false);
    expect(wrapper.text()).toContain("Không có gì chờ bạn duyệt");
  });
});

const HOME = {
  today: "2026-12-25",
  approvals: { total: 3, groups: [{ type: "change", label: "Phát sinh chờ quyết định", icon: "git-pull-request", count: 3 }],
    top: [{ type: "change", label: "Phát sinh chờ quyết định", icon: "git-pull-request", name: "PS-1", title: "Thêm cột",
      project_title: "Nhà xưởng", since: "2026-12-22 10:00:00", route: "/pm/du-an/P1/phat-sinh" }], archive: null },
  tasks: { late: 1, today: 1, week: 2, pending: 0, more: false, rows: [
    { name: "T-1", subject: "Đổ móng", pm_wbs_code: "1.1", project_name: "Nhà xưởng", status_label: "Đang làm", progress: 40,
      exp_end_date: "2026-12-20", pm_delay_days: 3, bucket: "late" },
    { name: "T-2", subject: "Xây tường", project_name: "Nhà xưởng", status_label: "Mở", progress: 0,
      exp_end_date: "2026-12-25", bucket: "today" },
    { name: "T-3", subject: "Trát", project_name: "Nhà xưởng", status_label: "Mở", progress: 0,
      exp_end_date: "2026-12-29", bucket: "week" }] },
  alerts_open: 5,
  projects: { count: 1, totals: { Đỏ: 1, Vàng: 0, Xanh: 4, "": 0 }, rows: [
    { name: "P1", project_name: "Nhà xưởng", pm_health: "Đỏ", percent_complete: 33, planned_progress: 44, late: 2, alerts_open: 6 }] },
  activity: [entry(3, "vo", "Hệ thống", { project: "P1", project_title: "Nhà xưởng" }),
    entry(2, "vo", "Hệ thống", { project: "P1", project_title: "Nhà xưởng" })],
  actions: [{ label: "Việc của tôi", route: "/pm/viec-cua-toi", icon: "clipboard-check" }],
  all_projects: false,
  can_view_all: false,
};

describe("Tổng quan", () => {
  it("greets, counts and links the four figures", async () => {
    api.home.mockResolvedValue(HOME);
    const { wrapper } = await mounted(DashboardHome, "/");
    expect(wrapper.find("h1").text()).toBe("Tổng quan");
    expect(wrapper.text()).toContain("Hôm nay Thứ sáu, 25/12/2026.");
    const kpi = (key) => wrapper.find(`[data-kpi=${key}]`);
    expect(kpi("late").find(".kpi-value").text()).toBe("1");
    expect(kpi("week").find(".kpi-note").text()).toBe("1 việc hôm nay");
    expect(kpi("approvals").attributes("href")).toBe("/cho-duyet");
    expect(kpi("alerts").find(".kpi-value").text()).toBe("5");
    expect(badges.value[APPROVALS_ROUTE]).toBe(3);
    expect(badges.value[ALERTS_ROUTE]).toBe(5);
    expect(wrapper.find("[data-quick-action]").attributes("href")).toBe("/viec-cua-toi");
  });

  it("shows what waits, the week, the projects and the activity", async () => {
    api.home.mockResolvedValue(HOME);
    const { wrapper } = await mounted(DashboardHome, "/");
    expect(wrapper.find("[data-home-approvals] [data-approval=change] a").attributes("href")).toBe("/du-an/P1/phat-sinh");
    const week = wrapper.findAll("[data-week-task]");
    expect(week.map((w) => w.find(".badge").text())).toEqual(["Trễ 3 ngày", "Hôm nay", "29/12/2026"]);
    expect(wrapper.find("[data-home-project]").text()).toContain("33% · kế hoạch 44% · 2 việc trễ · 6 cảnh báo");
    expect(wrapper.find("[data-home-activity] [data-activity-run]").attributes("data-count")).toBe("2");
    expect(wrapper.find("[data-home-health]").exists()).toBe(false);  // not a leader
    expect(wrapper.find("[data-home-archive]").exists()).toBe(false);
  });

  it("gives leaders the projects by health and the archivist the archive queue", async () => {
    api.home.mockResolvedValue({ ...HOME, all_projects: true, approvals: { ...HOME.approvals, archive: {
      type: "archive_file", label: "Hồ sơ chờ nộp lưu", icon: "archive", count: 13,
      items: [{ name: "AF-1", title: "01.01 Hợp đồng", project_title: "Nhà kho", note: "4 tài liệu", route: "/pm/luu-tru/AF-1" }] } } });
    const { wrapper } = await mounted(DashboardHome, "/");
    expect(wrapper.find("[data-home-health]").text()).toMatch(/Đỏ\s*1.*Vàng\s*0.*Xanh\s*4/s);
    expect(wrapper.find("[data-home-archive]").text()).toContain("13 hồ sơ chờ nộp lưu");
    expect(wrapper.find("[data-home-archive] a[href='/luu-tru/AF-1']").exists()).toBe(true);
  });

  it("an empty day reads as such, and an error can be retried", async () => {
    api.home.mockRejectedValueOnce(new Error("Mất kết nối"));
    const { wrapper } = await mounted(DashboardHome, "/");
    expect(wrapper.find("[role=alert]").text()).toContain("Mất kết nối");
    api.home.mockResolvedValue({ ...HOME, approvals: { total: 0, groups: [], top: [], archive: null },
      tasks: { late: 0, today: 0, week: 0, pending: 0, more: false, rows: [] }, activity: [] });
    await wrapper.find("[role=alert] button").trigger("click");
    await flushPromises();
    expect(wrapper.find("[role=alert]").exists()).toBe(false);
    expect(wrapper.text()).toContain("Không có gì chờ bạn duyệt");
    expect(wrapper.text()).toContain("Không có việc quá hạn hay đến hạn trong 7 ngày tới");
    expect(wrapper.text()).toContain("Chưa có hoạt động nào");
  });
});
