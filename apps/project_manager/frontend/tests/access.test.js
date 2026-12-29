import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { vScrollRegion } from "../src/lib/scrollRegion.js";
import { toasts } from "../src/lib/toast.js";
import { chunkFailed, routes } from "../src/router.js";

// M13 U7: pages most people open now and then load on demand; field screens stay in the first load so they open
// offline. A page file that cannot be fetched says why (offline) or reloads once (a newer build replaced it).
const byName = (name) => routes.find((route) => route.name === name);
const lazy = (route) => typeof route.component === "function" && !route.component.setup && !route.component.render;

afterEach(() => {
  toasts.splice(0);
  vi.restoreAllMocks();
});

describe("pages loaded on demand", () => {
  it("loads administration, reports, form templates and the overviews when opened", async () => {
    for (const name of ["users", "roles", "logs", "monitor", "reports", "report", "form-templates", "form-template",
      "performance", "workload", "portfolio", "style-guide"]) {
      expect(lazy(byName(name)), name).toBe(true);
    }
    const loaded = await byName("workload").component();
    expect(loaded.default.__name || loaded.default.name).toBe("WorkloadPage");
  });

  it("keeps the screens used on site in the first load, so they open offline", () => {
    for (const name of ["home", "my-tasks", "approvals", "alerts", "projects", "project", "task", "outbox", "form", "master"]) {
      expect(lazy(byName(name)), name).toBe(false);
    }
  });
});

describe("a page file that cannot be fetched", () => {
  const failure = new TypeError("Failed to fetch dynamically imported module: /assets/project_manager/spa/assets/UsersPage-x.js");
  const fakeWindow = (onLine) => {
    const store = {};
    return {
      navigator: { onLine },
      sessionStorage: { getItem: (key) => store[key] ?? null, setItem: (key, value) => { store[key] = value; } },
      location: { assign: vi.fn() },
    };
  };

  it("offline: says the screen needs the network the first time, and stays put", () => {
    const win = fakeWindow(false);
    expect(chunkFailed(failure, { fullPath: "/quan-tri/nguoi-dung" }, win)).toBe(true);
    expect(win.location.assign).not.toHaveBeenCalled();
    expect(toasts.at(-1)).toMatchObject({ kind: "error" });
    expect(toasts.at(-1).message).toContain("cần mạng");
  });

  it("online: loads the page afresh from the server once (a newer build replaced the file)", () => {
    const win = fakeWindow(true);
    expect(chunkFailed(failure, { fullPath: "/bao-cao/tien-do-du-an" }, win)).toBe(true);
    expect(win.location.assign).toHaveBeenCalledWith("/pm/bao-cao/tien-do-du-an");
    expect(chunkFailed(failure, { fullPath: "/bao-cao/tien-do-du-an" }, win)).toBe(false); // no loop
    expect(win.location.assign).toHaveBeenCalledTimes(1);
  });

  it("leaves other errors to the router", () => {
    expect(chunkFailed(new Error("boom"), { fullPath: "/" }, fakeWindow(true))).toBe(false);
  });
});

describe("v-scroll-region", () => {
  // jsdom lays nothing out: give the box the sizes a browser would
  const sized = (el, { scrollWidth, clientWidth }) => {
    Object.defineProperty(el, "scrollWidth", { configurable: true, get: () => scrollWidth });
    Object.defineProperty(el, "clientWidth", { configurable: true, get: () => clientWidth });
  };
  const host = (template) => ({ directives: { scrollRegion: vScrollRegion }, template, data: () => ({ rows: 1 }) });

  it("makes a box that scrolls sideways a named tab stop, and leaves it alone when everything fits", async () => {
    const wrapper = mount(host('<div v-scroll-region class="table-wrap" style="overflow-x: auto"><table><tr v-for="n in rows" :key="n"><td>{{ n }}</td></tr></table></div>'));
    const el = wrapper.element;
    expect(el.hasAttribute("tabindex")).toBe(false); // jsdom: 0 = 0, it fits

    sized(el, { scrollWidth: 900, clientWidth: 390 });
    wrapper.vm.rows = 2;
    await nextTick();
    expect(el.getAttribute("tabindex")).toBe("0");
    expect(el.getAttribute("role")).toBe("region");
    expect(el.getAttribute("aria-label")).toBe("Bảng, cuộn để xem thêm");

    sized(el, { scrollWidth: 390, clientWidth: 390 });
    wrapper.vm.rows = 3;
    await nextTick();
    expect(el.hasAttribute("tabindex")).toBe(false);
    expect(el.hasAttribute("role")).toBe(false);
    expect(el.hasAttribute("aria-label")).toBe(false);
  });

  it("keeps a name the box already has, and takes one given to it", async () => {
    const labelled = mount(host('<section v-scroll-region aria-labelledby="t" style="overflow-x: auto"><h2 id="t">Theo tổ đội</h2><p v-for="n in rows" :key="n">{{ n }}</p></section>'));
    sized(labelled.element, { scrollWidth: 800, clientWidth: 390 });
    labelled.vm.rows = 2;
    await nextTick();
    expect(labelled.element.getAttribute("tabindex")).toBe("0");
    expect(labelled.element.hasAttribute("aria-label")).toBe(false);
    expect(labelled.element.hasAttribute("role")).toBe(false); // a labelled <section> is a region already

    const named = mount(host(`<div v-scroll-region="'Các cột Kanban'" style="overflow-x: auto"><p v-for="n in rows" :key="n">{{ n }}</p></div>`));
    sized(named.element, { scrollWidth: 800, clientWidth: 390 });
    named.vm.rows = 2;
    await nextTick();
    expect(named.element.getAttribute("aria-label")).toBe("Các cột Kanban");
  });
});
