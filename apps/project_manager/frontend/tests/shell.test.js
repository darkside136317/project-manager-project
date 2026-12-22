// M13 U3: the app's frame — breadcrumb, pinned and recent projects, the folding sidebar, grouped project tabs, Ctrl K.
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

vi.mock("../src/lib/api.js", () => ({
  api: {
    projects: { overview: vi.fn(), setPin: vi.fn(), list: vi.fn() },
  },
  call: vi.fn(),
}));

import { api } from "../src/lib/api.js";
import { boot } from "../src/lib/boot.js";
import CommandPalette from "../src/components/CommandPalette.vue";
import SidebarNav from "../src/components/SidebarNav.vue";
import AppShell from "../src/components/AppShell.vue";
import {
  fold, folded, forgetRecent, navEntry, openGroups, pinned, recent, recentProjects, remember, RECENT_LIMIT, setFolded,
  setGroupOpen, setPinned, trail,
} from "../src/lib/nav.js";
import { pageCrumbs } from "../src/lib/page.js";
import { projectTabs } from "../src/modules.js";
import ProjectPage from "../src/pages/ProjectPage.vue";
import { routes } from "../src/router.js";
import { groupTabs, PROJECT_TABS, TAB_GROUPS } from "../src/lib/work.js";

const NAV = [
  { group: "Tổng quan", items: [{ label: "Tổng quan", route: "/pm", icon: "layout-dashboard" }] },
  { group: "Công việc", items: [
    { label: "Việc của tôi", route: "/pm/viec-cua-toi", icon: "clipboard-check", badge: 2 },
    { label: "Dự án", route: "/pm/du-an", icon: "folder-kanban" }] },
  { group: "Danh mục", items: [{ label: "Đội, tổ", route: "/pm/danh-muc/doi-to", icon: "users" }] },
];

async function routerAt(path) {
  const router = createRouter({ history: createMemoryHistory(), routes });
  await router.push(path);
  await router.isReady();
  return router;
}

beforeEach(() => {
  boot.nav = NAV;
  localStorage.clear();
  forgetRecent();
  pinned.value = [];
  openGroups.value = [];
  setFolded(false);
  pageCrumbs.value = null;
});
afterEach(() => {
  while (mounted.length) mounted.pop().unmount();
  vi.useRealTimers();
  boot.nav = [];
});

describe("breadcrumb", () => {
  it("comes from the sidebar entry of the page and its title", () => {
    expect(trail("/", "Tổng quan", NAV)).toEqual([{ label: "Tổng quan" }]);
    expect(trail("/viec-cua-toi", "Việc của tôi", NAV)).toEqual([{ label: "Công việc" }, { label: "Việc của tôi" }]);
    expect(trail("/du-an/P1", "Nhà xưởng", NAV)).toEqual([{ label: "Công việc" }, { label: "Dự án", to: "/du-an" }, { label: "Nhà xưởng" }]);
    expect(trail("/cong-viec/T1", "Đổ móng", NAV)).toEqual([{ label: "Đổ móng" }]);
  });

  it("picks the sidebar entry with the longest matching route", () => {
    const nav = [{ group: "A", items: [{ label: "Dự án", route: "/pm/du-an" }, { label: "Mẫu", route: "/pm/du-an/mau" }] }];
    expect(navEntry("/du-an/mau/x", nav).item.label).toBe("Mẫu");
    expect(navEntry("/du-an-khac", nav)).toBeNull();
  });

  it("shows only the last crumb on a phone, and a page may set its own", async () => {
    const router = await routerAt("/viec-cua-toi");
    const wrapper = mount(AppShell, { global: { plugins: [router], stubs: { NotificationBell: true, UserMenu: true, NetworkStatus: true } } });
    const items = wrapper.find('nav[aria-label="Vị trí"]').findAll("li");
    expect(items.map((li) => li.text())).toEqual(["Công việc", "Việc của tôi"]);
    expect(items[0].classes()).toContain("hidden");
    expect(items[1].find('[aria-current="page"]').exists()).toBe(true);
    pageCrumbs.value = [{ label: "Dự án", to: "/du-an" }, { label: "Nhà xưởng" }];
    await flushPromises();
    expect(wrapper.find('nav[aria-label="Vị trí"] a').attributes("href")).toBe("/du-an");
  });
});

describe("recent and pinned projects", () => {
  it("keeps what was opened lately, newest first, once each, at most RECENT_LIMIT, in this browser", () => {
    remember({ kind: "project", name: "P1", label: "Nhà xưởng", hint: "XD01" });
    remember({ kind: "task", name: "T1", label: "1.1 Đổ móng" });
    remember({ kind: "project", name: "P1", label: "Nhà xưởng" });
    remember({ kind: "other", name: "X" });
    remember({ kind: "project", name: "" });
    expect(recent.value.map((row) => `${row.kind}:${row.name}`)).toEqual(["project:P1", "task:T1"]);
    expect(JSON.parse(localStorage.getItem("pm-recent"))).toHaveLength(2);
    for (let i = 0; i < RECENT_LIMIT + 3; i += 1) remember({ kind: "task", name: `T${i}`, label: `Việc ${i}` });
    expect(recent.value).toHaveLength(RECENT_LIMIT);
    forgetRecent();
    expect(recent.value).toEqual([]);
    expect(localStorage.getItem("pm-recent")).toBeNull();
  });

  it("does not list a pinned project again under Gần đây", () => {
    remember({ kind: "project", name: "P1", label: "Nhà xưởng" });
    remember({ kind: "project", name: "P2", label: "Nhà phố" });
    pinned.value = [{ name: "P1", project_name: "Nhà xưởng" }];
    expect(recentProjects.value.map((row) => row.name)).toEqual(["P2"]);
  });

  it("pins through the server, which keeps the list", async () => {
    api.projects.setPin.mockResolvedValue([{ name: "P1", project_name: "Nhà xưởng" }]);
    await setPinned("P1", true);
    expect(api.projects.setPin).toHaveBeenCalledWith("P1", true);
    expect(pinned.value.map((row) => row.name)).toEqual(["P1"]);
  });

  it("matches what was typed without accents", () => {
    expect(fold("Nhà xưởng Đồng Nai")).toBe("nha xuong dong nai");
  });
});

describe("sidebar", () => {
  it("shows pinned and recent projects, and remembers the groups left open", async () => {
    const router = await routerAt("/viec-cua-toi");
    pinned.value = [{ name: "P1", project_name: "Nhà xưởng", pm_health: "Đỏ" }];
    remember({ kind: "project", name: "P2", label: "Nhà phố" });
    const wrapper = mount(SidebarNav, { global: { plugins: [router] } });
    await flushPromises();
    expect(wrapper.find("[data-nav-pinned]").text()).toContain("Nhà xưởng");
    expect(wrapper.find("[data-nav-pinned]").text()).toContain("sức khỏe Đỏ");
    expect(wrapper.find("[data-nav-recent]").text()).toContain("Nhà phố");
    expect(openGroups.value).toEqual(["Công việc"]);  // the group of the page opens
    const toggles = wrapper.findAll(".nav-group-toggle");
    await toggles[2].trigger("click");  // open Danh mục: Công việc stays open
    expect(openGroups.value).toEqual(["Công việc", "Danh mục"]);
    expect(JSON.parse(localStorage.getItem("pm-nav-open"))).toEqual(["Công việc", "Danh mục"]);
    await toggles[1].trigger("click");
    expect(openGroups.value).toEqual(["Danh mục"]);
    expect(wrapper.find("#nav-group-1").classes()).toContain("hidden");
  });

  it("folded on a computer: every screen as an icon with its name for screen readers", async () => {
    const router = await routerAt("/");
    setFolded(true);
    expect(localStorage.getItem("pm-sidebar-folded")).toBe("true");
    const wrapper = mount(SidebarNav, { props: { folded: true }, global: { plugins: [router] } });
    await flushPromises();
    const closed = wrapper.find("#nav-group-1");
    expect(closed.classes()).toEqual(expect.arrayContaining(["hidden", "lg:block"]));  // shown on a computer anyway
    const link = wrapper.findAll("a.nav-item").find((a) => a.text().includes("Việc của tôi"));
    expect(link.attributes("title")).toBe("Việc của tôi");
    expect(link.attributes("aria-label")).toBe("Việc của tôi, 2 cần xử lý");
    setFolded(false);
    expect(folded.value).toBe(false);
    expect(localStorage.getItem("pm-sidebar-folded")).toBeNull();
  });
});

describe("project tab groups", () => {
  it("sort the tabs into the groups in their order and leave empty groups out", () => {
    const groups = groupTabs(PROJECT_TABS);
    expect(groups.map((group) => group.label)).toEqual(["Tổng quan", "Kế hoạch", "Kiểm soát", "Nhân sự", "Hồ sơ", "Trao đổi"]);
    expect(groups[1].tabs.map((tab) => tab.slug)).toEqual(["cong-viec", "gantt", "kanban", "lich", "baseline"]);
    expect(TAB_GROUPS.map((group) => group.label)).toContain("Hiện trường");  // a layer's group
    expect(groupTabs([{ slug: "x", label: "X", icon: "x", group: "Mới" }, { slug: "y", label: "Y", icon: "y" }]).map((g) => g.label))
      .toEqual(["Mới", "Khác"]);
  });

  it("a layer's tab names its group or joins the group of the tab it follows (older layers name none)", () => {
    const base = [{ slug: "cong-viec", group: "Kế hoạch" }, { slug: "tai-lieu", group: "Hồ sơ" }];
    const layer = { name: "l", projectTabs: [{ slug: "boq", after: "cong-viec" }, { slug: "nk", after: "tai-lieu", group: "Hiện trường" },
      { slug: "z", after: "nowhere" }] };
    const tabs = projectTabs(base, [layer]);
    expect(Object.fromEntries(tabs.map((tab) => [tab.slug, tab.group]))).toEqual({ "cong-viec": "Kế hoạch", boq: "Kế hoạch", nk: "Hiện trường",
      "tai-lieu": "Hồ sơ", z: undefined });
  });
});

const OVERVIEW = {
  project: { name: "P1", project_name: "Nhà xưởng", pm_code: "XD01", pm_state: "Đang thực hiện", pm_health: "Vàng",
    percent_complete: 40, expected_start_date: "2026-11-01", expected_end_date: "2027-01-31" },
  manager_name: "Trần Quản Lý", planned_progress: 50, pinned: false, can: {},
};
const STUBS = { OverviewTab: true, WbsTab: true, GanttTab: true, KanbanTab: true, DocumentsTab: true, FormsTab: true, TaskDrawer: true };

const mounted = [];
async function mountProject(path) {
  api.projects.overview.mockResolvedValue(OVERVIEW);
  const router = await routerAt(path);
  const wrapper = mount(ProjectPage, { global: { plugins: [router], stubs: STUBS } });
  mounted.push(wrapper);
  await flushPromises();
  return { wrapper, router };
}

describe("project page", () => {
  it("has a compact header, groups over the tabs of the open group, and its breadcrumb", async () => {
    const { wrapper } = await mountProject("/du-an/P1/gantt");
    expect(wrapper.find("[data-project-header] h1").text()).toBe("Nhà xưởng");
    expect(wrapper.find("[data-project-header]").text()).toContain("Trần Quản Lý");
    expect(wrapper.find('[role="progressbar"]').attributes("aria-label")).toBe("Tiến độ dự án");
    const groups = wrapper.findAll("[data-tab-group]");
    expect(groups.map((link) => link.text())).toEqual(["Tổng quan", "Kế hoạch", "Kiểm soát", "Nhân sự", "Hồ sơ", "Trao đổi"]);
    expect(groups[1].attributes("aria-current")).toBe("true");
    const nav = wrapper.find('nav[aria-label="Các mục của dự án"]');
    expect(nav.text()).toContain("Baseline");
    expect(nav.find('[aria-current="page"]').text()).toBe("Gantt");
    expect(pageCrumbs.value).toEqual([{ label: "Dự án", to: "/du-an" }, { label: "Nhà xưởng", to: "/du-an/P1" }, { label: "Gantt" }]);
    expect(recent.value[0]).toMatchObject({ kind: "project", name: "P1", label: "Nhà xưởng", hint: "XD01" });
  });

  it("opens a group on the tab last used in it", async () => {
    const { wrapper, router } = await mountProject("/du-an/P1/gantt");
    await router.push("/du-an/P1/tai-lieu");
    await flushPromises();
    const plan = wrapper.findAll("[data-tab-group]").find((link) => link.text() === "Kế hoạch");
    expect(plan.attributes("href")).toBe("/du-an/P1/gantt");
    const files = wrapper.findAll("[data-tab-group]").find((link) => link.text() === "Hồ sơ");
    expect(files.attributes("href")).toBe("/du-an/P1/tai-lieu");
  });

  it("on a phone the sections are one list in groups", async () => {
    const { wrapper, router } = await mountProject("/du-an/P1/tong-quan");
    const select = wrapper.find("#project-section");
    expect(select.findAll("optgroup").map((group) => group.attributes("label"))).toEqual(["Tổng quan", "Kế hoạch", "Kiểm soát", "Nhân sự", "Hồ sơ", "Trao đổi"]);
    await select.setValue("kanban");
    await flushPromises();
    expect(router.currentRoute.value.path).toBe("/du-an/P1/kanban");
  });

  it("pins the project from its header", async () => {
    const { wrapper } = await mountProject("/du-an/P1/tong-quan");
    api.projects.setPin.mockResolvedValue([{ name: "P1", project_name: "Nhà xưởng" }]);
    const button = wrapper.find('button[aria-pressed]');
    expect(button.text()).toBe("Ghim");
    await button.trigger("click");
    await flushPromises();
    expect(api.projects.setPin).toHaveBeenCalledWith("P1", true);
    expect(button.attributes("aria-pressed")).toBe("true");
    expect(button.text()).toBe("Bỏ ghim");
  });
});

describe("Ctrl K", () => {
  it("lists pinned and recent projects, and screens; typing without accents finds them", async () => {
    const router = await routerAt("/");
    pinned.value = [{ name: "P1", project_name: "Nhà xưởng Tân Uyên", pm_code: "XD01" }];
    remember({ kind: "project", name: "P2", label: "Nhà phố anh Minh", hint: "NP01" });
    remember({ kind: "project", name: "P1", label: "Nhà xưởng Tân Uyên" });
    const wrapper = mount(CommandPalette, { props: { open: false }, global: { plugins: [router] }, attachTo: document.body });
    await wrapper.setProps({ open: true });
    await flushPromises();
    const groups = () => [...document.querySelectorAll('[role="listbox"] li[role="presentation"]')].map((li) => li.textContent.trim());
    const options = () => [...document.querySelectorAll('[role="option"]')].map((li) => li.textContent.trim());
    expect(groups()).toEqual(["Dự án ghim", "Gần đây", "Đi tới"]);
    expect(options().filter((text) => text.includes("Nhà xưởng"))).toHaveLength(1);  // once, though pinned and recent
    vi.useFakeTimers();
    api.projects.list.mockResolvedValue({ rows: [{ name: "P2", project_name: "Nhà phố anh Minh", pm_code: "NP01" }, { name: "P3", project_name: "Nhà phố B", pm_code: "NP02" }] });
    const input = document.querySelector('input[aria-label="Tìm nhanh"]');
    input.value = "nha pho";
    input.dispatchEvent(new Event("input"));
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(api.projects.list).toHaveBeenCalledWith({ search: "nha pho", limit: 6 });
    expect(options().map((text) => text.split("NP")[0].trim())).toEqual(["Nhà phố anh Minh", "Nhà phố B"]);
    wrapper.unmount();
  });
});
