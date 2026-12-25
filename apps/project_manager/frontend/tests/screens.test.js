import { readFileSync } from "node:fs";
import { resolve as joinPath } from "node:path";
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

vi.mock("../src/lib/api.js", () => ({
  api: { get: vi.fn(), save: vi.fn(), remove: vi.fn() },
  call: vi.fn(),
}));

import ConfirmHost from "../src/components/ConfirmHost.vue";
import EmptyState from "../src/components/EmptyState.vue";
import LoadingState from "../src/components/LoadingState.vue";
import PageHeader from "../src/components/PageHeader.vue";
import RecordDrawer from "../src/components/RecordDrawer.vue";
import { confirmAction, pending } from "../src/lib/confirm.js";

// M13 U6, one look for every screen: the page head, what a screen shows while it loads or has nothing, one way to ask
// "are you sure?", and charts drawn in the colours of the design tokens.
const source = (path) => readFileSync(joinPath(process.cwd(), path), "utf-8");
const router = () => createRouter({ history: createMemoryHistory(), routes: [{ path: "/:any(.*)", component: { template: "<div />" } }] });

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("PageHeader v2", () => {
  it("shows the title, the line under it, badges after the title and the actions on the right", () => {
    const wrapper = mount(PageHeader, {
      props: { title: "Phiếu kiểm tra", subtitle: "CL-CHUNG, phiên bản 1" },
      slots: { meta: '<span class="badge">Đang dùng</span>', default: "<button>Tạo phiên bản mới</button>" },
      global: { plugins: [router()] },
    });
    expect(wrapper.get("h1").text()).toBe("Phiếu kiểm tra");
    expect(wrapper.get("h1").element.nextElementSibling.textContent).toBe("Đang dùng");
    expect(wrapper.text()).toContain("CL-CHUNG, phiên bản 1");
    expect(wrapper.find("button").text()).toBe("Tạo phiên bản mới");
    expect(wrapper.find("[data-page-back]").exists()).toBe(false); // the breadcrumb of the app frame does that
  });

  it("links back to a parent the breadcrumb does not show, and draws no empty action box", () => {
    const wrapper = mount(PageHeader, {
      props: { title: "Biên bản nghiệm thu", back: "/du-an/P-1/cong-viec", backLabel: "1.5 Bê tông móng" },
      global: { plugins: [router()] },
    });
    expect(wrapper.get("[data-page-back]").text()).toBe("1.5 Bê tông móng");
    expect(wrapper.get("[data-page-back]").attributes("href")).toBe("/du-an/P-1/cong-viec");
    expect(wrapper.get("[data-page-header]").element.children).toHaveLength(1);
  });
});

describe("states of a screen", () => {
  it("EmptyState can be the page heading (403, 404) and holds its action buttons", () => {
    const wrapper = mount(EmptyState, { props: { title: "Không tìm thấy trang", heading: 1 }, slots: { default: "<a>Về trang Tổng quan</a>" } });
    expect(wrapper.get("h1").text()).toBe("Không tìm thấy trang");
    expect(wrapper.get("[data-empty]").text()).toContain("Về trang Tổng quan");
    expect(mount(EmptyState, { props: { title: "Chưa có" } }).find("h1").exists()).toBe(false);
  });

  it("LoadingState draws grey bars in the shape of what is coming and tells screen readers once", () => {
    for (const variant of ["lines", "cards", "form"]) {
      const wrapper = mount(LoadingState, { props: { variant, rows: 3 } });
      expect(wrapper.get('[role="status"]').attributes("data-loading")).toBe(variant);
      expect(wrapper.get(".sr-only").text()).toBe("Đang tải…");
      expect(wrapper.findAll(".skeleton").length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("one way to ask before losing something", () => {
  it("draws the question in the app's dialog and resolves with the answer", async () => {
    const host = mount(ConfirmHost, { attachTo: document.body });
    const ask = vi.spyOn(window, "confirm");
    const first = confirmAction({ title: "Xóa ca máy", message: "Xóa ca này?", confirmText: "Xóa", danger: true });
    await flushPromises();
    expect(pending.open).toBe(true);
    const dialog = document.querySelector('[role="alertdialog"]');
    expect(dialog.getAttribute("aria-label")).toBe("Xóa ca máy");
    [...dialog.querySelectorAll("button")].find((b) => b.textContent.includes("Xóa")).click();
    expect(await first).toBe(true);

    const second = confirmAction({ title: "Bỏ mục chưa gửi" });
    await flushPromises();
    [...document.querySelectorAll('[role="alertdialog"] button')].find((b) => b.textContent.trim() === "Hủy").click();
    expect(await second).toBe(false);
    expect(ask).not.toHaveBeenCalled();

    const third = confirmAction({ title: "Hủy đặt máy" });
    host.unmount(); // a host that goes away answers no
    expect(await third).toBe(false);
  });

  it("falls back to the browser's confirm box where no host is mounted", async () => {
    const ask = vi.spyOn(window, "confirm").mockReturnValue(true);
    expect(await confirmAction({ title: "Xóa", message: "Xóa kỳ nghỉ này?" })).toBe(true);
    expect(ask).toHaveBeenCalledWith("Xóa kỳ nghỉ này?");
  });

  it("closing a record drawer with unsaved changes asks in a dialog, not window.confirm", async () => {
    const ask = vi.spyOn(window, "confirm");
    const meta = { doctype: "PM Thing", label: "Mục", title_field: "title", fields: [{ fieldname: "title", fieldtype: "Data", label: "Tiêu đề" }],
                   layout: [{ title: null, columns: [["title"]] }],
                   permissions: { create: 1, write: 1, delete: 0 } };
    const wrapper = mount(RecordDrawer, { props: { open: true, meta }, attachTo: document.body, global: { plugins: [router()] } });
    await flushPromises();
    const input = document.querySelector("#f-title");
    input.value = "Thép";
    input.dispatchEvent(new Event("input"));
    await flushPromises();
    const buttons = () => [...document.querySelectorAll("button")];
    buttons().find((b) => b.textContent.trim() === "Hủy").click();
    await flushPromises();
    expect(wrapper.emitted("close")).toBeUndefined();
    expect(document.querySelector('[role="alertdialog"]').getAttribute("aria-label")).toBe("Bỏ thay đổi chưa lưu?");
    buttons().find((b) => b.textContent.trim() === "Bỏ thay đổi").click();
    await flushPromises();
    expect(wrapper.emitted("close")).toHaveLength(1);
    expect(ask).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});

describe("drawer buttons sit in the footer bar", () => {
  it.each([
    ["src/pages/ReportPage.vue", "schedule-form"],
    ["src/pages/project/DocumentsTab.vue", "document-upload"],
  ])("%s submits its form from the footer", (path, id) => {
    const text = source(path);
    expect(text).toContain(`id="${id}"`);
    const footer = text.slice(text.indexOf("#footer"));
    expect(footer).toMatch(new RegExp(`type="submit" form="${id}"|form="${id}" type="submit"`));
  });
});

describe("charts take their colours from the tokens", () => {
  it("the S-curve draws the work done in the chart-actual colour and the plan in chart-plan", () => {
    const text = source("src/components/SCurve.vue");
    expect(text).toContain("--series-actual: var(--pm-chart-actual)");
    expect(text).toContain("--series-plan: var(--pm-chart-plan)");
    expect(text).not.toMatch(/--series-(actual|plan):\s*#/);
  });

  it("the Gantt chart reads the chart tokens and reads them again when the brand colour changes", () => {
    const text = source("src/components/gantt/GanttChart.vue");
    for (const token of ["actual", "plan", "critical", "forecast", "today", "group"]) expect(text).toContain(`--pm-chart-${token}`);
    expect(text).toContain('getElementById("pm-brand")');
    expect(text).not.toMatch(/\bc\.(primary|danger|warning|success)\b/);
  });

  it("the Gantt legend and the portfolio sparkline use the same tokens", () => {
    const legend = source("src/pages/project/GanttTab.vue");
    for (const token of ["actual", "critical", "plan", "forecast", "today"]) expect(legend).toContain(`var(--pm-chart-${token})`);
    expect(source("src/pages/PortfolioPage.vue")).toContain('stroke="var(--pm-chart-actual)"');
  });
});
