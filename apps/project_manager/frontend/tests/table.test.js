// M13 U4: the app's one table (DataTable v2), the row above lists (ListToolbar), the one colour map of states.
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DataTable from "../src/components/DataTable.vue";
import Drawer from "../src/components/Drawer.vue";
import FieldInput from "../src/components/FieldInput.vue";
import FormRenderer from "../src/components/FormRenderer.vue";
import ListToolbar from "../src/components/ListToolbar.vue";
import StatusBadge from "../src/components/StatusBadge.vue";
import { badgeClass, registerTones, toneFor } from "../src/lib/tone.js";
import { alertBadge, healthBadge } from "../src/lib/health.js";
import { statusBadge, stateBadge } from "../src/lib/work.js";
import { formStateBadge, templateStateBadge } from "../src/lib/forms.js";
import { levelBadge as riskBadge, stateBadge as controlBadge } from "../src/lib/control.js";
import {
  alignOf, cellText, deleteView, hiddenColumns, initials, metaColumns, nextSort, saveHiddenColumns, saveView, savedViews, sortRows, VIEW_LIMIT,
} from "../src/lib/table.js";

const COLUMNS = [
  { key: "title", label: "Tên" },
  { key: "qty", label: "Số lượng", type: "number" },
  { key: "amount", label: "Thành tiền", type: "money" },
  { key: "status", label: "Trạng thái", type: "status", tone: "form" },
  { key: "owner", label: "Người lập", type: "user" },
  { key: "progress", label: "Tiến độ", type: "progress", hidden: true },
];
const ROWS = [
  { name: "A", title: "Xi măng", qty: 1200, amount: 1234567, status: "Đã duyệt", owner: "Trần Quản Lý", progress: 40 },
  { name: "B", title: "Thép", qty: 3.5, amount: 900000, status: "Nháp", owner: "", progress: 100 },
];

let mounted = [];
const mountIt = (component, options) => {
  const wrapper = mount(component, { attachTo: document.body, ...options });
  mounted.push(wrapper);
  return wrapper;
};

beforeEach(() => localStorage.clear());
afterEach(() => {
  mounted.forEach((w) => w.unmount());
  mounted = [];
  delete window.matchMedia;
});

describe("tone: one place for the colour of a state", () => {
  it("looks in the domain first, then the generic words", () => {
    expect(toneFor("Nháp", "form")).toBe("muted");
    expect(toneFor("Nháp", "template")).toBe("warning");
    expect(toneFor("Đã duyệt")).toBe("success");
    expect(toneFor("Không biết", "form")).toBe("muted");
    expect(badgeClass("Đỏ", "health")).toBe("badge badge-danger");
  });

  it("the old helpers read the same map", () => {
    expect(statusBadge("Working")).toBe("badge badge-info");
    expect(stateBadge("Chờ nhận")).toBe("badge badge-warning");
    expect(healthBadge("Vàng")).toBe("badge badge-warning");
    expect(alertBadge("Đang mở")).toBe("badge badge-danger");
    expect(formStateBadge("Trả lại")).toBe("badge badge-danger");
    expect(templateStateBadge("Đang dùng")).toBe("badge badge-success");
    expect(riskBadge("Cao")).toBe("badge badge-danger");
    expect(controlBadge("Đã xảy ra")).toBe("badge badge-danger");
  });

  it("a layer adds its own domain", () => {
    registerTones("test-layer", { "Đã nộp lưu": "success" });
    expect(toneFor("Đã nộp lưu", "test-layer")).toBe("success");
    const badge = mount(StatusBadge, { props: { value: "Working", domain: "task", label: "Đang làm" } });
    expect(badge.classes()).toContain("badge-info");
    expect(badge.text()).toBe("Đang làm");
  });
});

describe("lib/table", () => {
  it("reads a value in the column's type", () => {
    expect(cellText({ type: "number" }, 1234.5)).toBe("1.234,5");
    expect(cellText({ type: "money" }, 1234567.4)).toBe("1.234.567");
    expect(cellText({ type: "percent" }, 33.33)).toBe("33,3%");
    expect(cellText({ type: "date" }, "2026-12-23")).toBe("23/12/2026");
    expect(cellText({ type: "datetime" }, "2026-12-23 08:05:00")).toBe("23/12/2026 08:05");
    expect(cellText({ type: "check" }, 1)).toBe("Có");
    expect(cellText({ type: "text" }, null)).toBe("");
    expect(cellText({ format: (v, row) => `${v} ${row.uom}` }, 3, { uom: "m3" })).toBe("3 m3");
    expect(alignOf({ type: "money" })).toBe("right");
    expect(alignOf({ type: "text" })).toBe("left");
    expect(initials("Trần Quản Lý")).toBe("TL");
    expect(initials("")).toBe("?");
  });

  it("turns a DocType's list meta into typed columns", () => {
    const columns = metaColumns({
      list_fields: ["title", "status", "qty", "due"],
      fields: [{ fieldname: "title", label: "Tên", fieldtype: "Data" }, { fieldname: "status", label: "Trạng thái", fieldtype: "Select" },
        { fieldname: "qty", label: "SL", fieldtype: "Int" }, { fieldname: "due", label: "Hạn", fieldtype: "Date" }],
    });
    expect(columns.map((c) => [c.key, c.type])).toEqual([["title", "text"], ["status", "status"], ["qty", "number"], ["due", "date"]]);
  });

  it("remembers hidden columns per table and saved views per list", () => {
    expect(hiddenColumns("t1", COLUMNS)).toEqual(["progress"]);
    saveHiddenColumns("t1", ["amount", "amount"]);
    expect(hiddenColumns("t1", COLUMNS)).toEqual(["amount"]);
    saveView("list", "Đang làm", { search: "xi", filters: { state: "Đang thực hiện" } });
    saveView("list", "Đang làm", { search: "thép", filters: {} });
    expect(savedViews("list")).toEqual([{ name: "Đang làm", search: "thép", filters: {} }]);
    for (let i = 0; i < VIEW_LIMIT + 2; i += 1) saveView("list", `V${i}`, {});
    expect(savedViews("list")).toHaveLength(VIEW_LIMIT);
    expect(savedViews("list")[0].name).toBe(`V${VIEW_LIMIT + 1}`);
    expect(deleteView("list", `V${VIEW_LIMIT + 1}`)).toHaveLength(VIEW_LIMIT - 1);
    localStorage.setItem("pm-views:guest:bad", "{not json");
    expect(savedViews("bad")).toEqual([]);
  });
});

describe("DataTable v2", () => {
  it("draws typed cells, hides the hidden columns, numbers on the right", () => {
    const wrapper = mountIt(DataTable, { props: { columns: COLUMNS, rows: ROWS, label: "Vật tư" } });
    const headers = wrapper.findAll("thead th").map((th) => th.text());
    expect(headers).toEqual(["Tên", "Số lượng", "Thành tiền", "Trạng thái", "Người lập"]);
    expect(wrapper.find("table").attributes("aria-label")).toBe("Vật tư");
    const cells = wrapper.findAll("tbody tr")[0].findAll("td");
    expect(cells[1].text()).toBe("1.200");
    expect(cells[1].classes()).toContain("num");
    expect(cells[2].text()).toBe("1.234.567");
    expect(cells[3].find(".badge").classes()).toContain("badge-success");
    expect(cells[4].find(".avatar").text()).toBe("TL");
  });

  it("sorts through its header buttons and says how it is sorted", async () => {
    const wrapper = mountIt(DataTable, { props: { columns: COLUMNS, rows: ROWS, sort: "qty desc" } });
    const qty = wrapper.findAll("thead th")[1];
    expect(qty.attributes("aria-sort")).toBe("descending");
    expect(wrapper.findAll("thead th")[0].attributes("aria-sort")).toBe("none");
    await qty.find("button").trigger("click");
    expect(wrapper.emitted("sort")[0]).toEqual(["qty"]);
    const plain = mountIt(DataTable, { props: { columns: COLUMNS, rows: ROWS } });
    expect(plain.find("thead button").exists()).toBe(false);
  });

  it("picks rows, one or all, and shows the actions on them", async () => {
    const wrapper = mountIt(DataTable, {
      props: { columns: COLUMNS, rows: ROWS, selectable: true, selected: [] },
      slots: { bulk: '<template #bulk="{ selected }"><button type="button">Duyệt {{ selected.length }}</button></template>' },
    });
    expect(wrapper.find(".bulk-bar").exists()).toBe(false);
    await wrapper.find('input[aria-label="Chọn Xi măng"]').setValue(true);
    expect(wrapper.emitted("update:selected")[0]).toEqual([["A"]]);
    await wrapper.setProps({ selected: ["A"] });
    expect(wrapper.find(".bulk-bar").text()).toContain("Đã chọn 1");
    expect(wrapper.find(".bulk-bar").text()).toContain("Duyệt 1");
    expect(wrapper.find('input[aria-label="Chọn tất cả"]').element.indeterminate).toBe(true);
    await wrapper.find('input[aria-label="Chọn tất cả"]').setValue(true);
    expect(wrapper.emitted("update:selected").at(-1)).toEqual([["A", "B"]]);
    await wrapper.find(".bulk-bar .btn-ghost").trigger("click");
    expect(wrapper.emitted("update:selected").at(-1)).toEqual([[]]);
  });

  it("lets a person hide columns and remembers it for that table", async () => {
    const wrapper = mountIt(DataTable, { props: { columns: COLUMNS, rows: ROWS, storageKey: "vat-tu" } });
    await wrapper.find('button[aria-label="Chọn cột hiển thị"]').trigger("click");
    const boxes = wrapper.findAll('[aria-label="Cột hiển thị"] input');
    expect(boxes).toHaveLength(COLUMNS.length - 1); // the first column stays
    await boxes[0].setValue(false); // Số lượng
    await boxes.at(-1).setValue(true); // Tiến độ
    expect(wrapper.findAll("thead th").map((th) => th.text())).toContain("Tiến độ");
    expect(wrapper.findAll("thead th").map((th) => th.text())).not.toContain("Số lượng");
    const again = mountIt(DataTable, { props: { columns: COLUMNS, rows: ROWS, storageKey: "vat-tu" } });
    expect(again.findAll("thead th").map((th) => th.text())).not.toContain("Số lượng");
    expect(again.find('[role="progressbar"]').exists()).toBe(true);
  });

  it("loading shows a skeleton, nothing shows the empty state, an error says so", async () => {
    const wrapper = mountIt(DataTable, { props: { columns: COLUMNS, rows: [], loading: true } });
    expect(wrapper.findAll(".skeleton").length).toBeGreaterThan(0);
    expect(wrapper.find("table").attributes("aria-busy")).toBe("true");
    await wrapper.setProps({ loading: false, emptyTitle: "Chưa có vật tư" });
    expect(wrapper.find("table").exists()).toBe(false);
    expect(wrapper.text()).toContain("Chưa có vật tư");
    await wrapper.setProps({ error: "Không đọc được" });
    expect(wrapper.find('[role="alert"]').text()).toBe("Không đọc được");
  });

  it("adds up in a footer row and opens a row by click or Enter", async () => {
    const wrapper = mountIt(DataTable, {
      props: { columns: COLUMNS, rows: ROWS, totals: { amount: 2134567 }, clickable: true,
        rowAttrs: (row) => ({ "data-material-row": row.name }) },
    });
    const foot = wrapper.findAll("tfoot td").map((td) => td.text());
    expect(foot[0]).toBe("Cộng");
    expect(foot[2]).toBe("2.134.567");
    const row = wrapper.find('[data-material-row="B"]');
    await row.trigger("click");
    await row.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("open")).toHaveLength(2);
    expect(wrapper.emitted("open")[0][0].name).toBe("B");
  });

  it("draws a cell from a slot", () => {
    const wrapper = mountIt(DataTable, {
      props: { columns: COLUMNS, rows: ROWS },
      slots: { "cell-title": '<template #cell-title="{ row }"><a :href="`/vat-tu/${row.name}`">{{ row.title }}</a></template>' },
    });
    expect(wrapper.find('a[href="/vat-tu/A"]').text()).toBe("Xi măng");
  });

  it("below 640 px the rows are cards of label: value, and only cards are in the page", async () => {
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const wrapper = mountIt(DataTable, {
      props: { columns: COLUMNS, rows: ROWS, label: "Vật tư", totals: { amount: 2134567 }, rowAttrs: (row) => ({ "data-material-row": row.name }) },
    });
    expect(wrapper.find("table").exists()).toBe(false);
    expect(wrapper.findAll("[data-material-row]")).toHaveLength(2);
    const card = wrapper.find('[data-material-row="A"]');
    expect(card.find(".font-medium").text()).toBe("Xi măng");
    expect(card.findAll("dt").map((dt) => dt.text())).toEqual(["Số lượng", "Thành tiền", "Trạng thái", "Người lập"]);
    expect(card.findAll("dd")[1].text()).toBe("1.234.567");
    expect(wrapper.find(".data-card-total").text()).toContain("2.134.567");
  });

  it("still takes a DocType's list meta (MasterList)", () => {
    const meta = { list_fields: ["title", "is_active"], fields: [{ fieldname: "title", label: "Tên", fieldtype: "Data" },
      { fieldname: "is_active", label: "Đang dùng", fieldtype: "Check" }] };
    const wrapper = mountIt(DataTable, { props: { meta, rows: [{ name: "X", title: "Tổ cốp pha", is_active: 1 }], clickable: true, sort: "modified desc" } });
    expect(wrapper.findAll("thead th").map((th) => th.text().trim())).toEqual(["Tên", "Đang dùng", "Mở"]);
    expect(wrapper.find("tbody .badge-success").text()).toBe("Có");
  });
});

describe("ListToolbar", () => {
  const FILTERS = [
    { fieldname: "state", label: "Tình trạng", fieldtype: "Select", options: ["Đang thực hiện", "Đóng"] },
    { fieldname: "templates", label: "Dự án mẫu", fieldtype: "Check" },
  ];

  it("waits for the typing to stop before searching", async () => {
    vi.useFakeTimers();
    const wrapper = mountIt(ListToolbar, { props: { search: "", searchLabel: "Tìm dự án" } });
    const input = wrapper.find('input[aria-label="Tìm dự án"]');
    await input.setValue("nha");
    await input.setValue("nha xuong");
    expect(wrapper.emitted("update:search")).toBeUndefined();
    vi.advanceTimersByTime(320);
    expect(wrapper.emitted("update:search")).toEqual([["nha xuong"]]);
    vi.useRealTimers();
  });

  it("filters in a panel: nothing changes until Áp dụng, then chips that remove one filter", async () => {
    const wrapper = mountIt(ListToolbar, { props: { filters: FILTERS, modelValue: { state: "", templates: 0 } } });
    await wrapper.find('button[aria-haspopup="dialog"]').trigger("click");
    const panel = wrapper.find('[role="dialog"][aria-label="Bộ lọc"]');
    await panel.find("select").setValue("Đóng");
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    await panel.find("form").trigger("submit");
    expect(wrapper.emitted("update:modelValue")[0][0]).toEqual({ state: "Đóng", templates: 0 });
    expect(wrapper.emitted("apply")).toHaveLength(1);
    await wrapper.setProps({ modelValue: { state: "Đóng", templates: 1 } });
    const chips = wrapper.findAll(".chip");
    expect(chips.map((c) => c.text())).toEqual(["Tình trạng: Đóng", "Dự án mẫu"]);
    expect(wrapper.find('button[aria-haspopup="dialog"]').text()).toContain("2");
    await wrapper.find('button[aria-label="Bỏ lọc Tình trạng"]').trigger("click");
    expect(wrapper.emitted("update:modelValue").at(-1)[0]).toEqual({ state: "", templates: 1 });
  });

  it("saves the search and filters as a view and brings them back", async () => {
    const wrapper = mountIt(ListToolbar, { props: { views: "du-an", filters: FILTERS, search: "xuong", modelValue: { state: "Đóng", templates: 0 } } });
    await wrapper.findAll("button").find((b) => b.text().includes("Chế độ xem")).trigger("click");
    await wrapper.find('input[aria-label="Tên chế độ xem"]').setValue("Đã đóng");
    await wrapper.find('[aria-label="Chế độ xem đã lưu"] form').trigger("submit");
    expect(savedViews("du-an")).toEqual([{ name: "Đã đóng", search: "xuong", filters: { state: "Đóng", templates: 0 } }]);
    await wrapper.setProps({ search: "", modelValue: { state: "", templates: 0 } });
    await wrapper.findAll("button").find((b) => b.text() === "Đã đóng").trigger("click");
    expect(wrapper.emitted("update:search").at(-1)).toEqual(["xuong"]);
    expect(wrapper.emitted("update:modelValue").at(-1)[0]).toEqual({ state: "Đóng", templates: 0 });
    await flushPromises();
  });
});

describe("sorting a list the server sends whole", () => {
  const columns = [{ key: "name", label: "Tên" }, { key: "spi", label: "SPI", type: "number" },
    { key: "health", label: "Sức khỏe", value: (row) => ["Đỏ", "Vàng", "Xanh"].indexOf(row.health) }];
  const rows = [{ name: "Nhà b", spi: 0.9, health: "Xanh" }, { name: "Nhà A", spi: null, health: "Đỏ" }, { name: "Nhà 10", spi: 1.1, health: "Vàng" },
    { name: "Nhà 9", spi: 0.7, health: "Đỏ" }];
  it("sorts numbers, Vietnamese text and computed values; empty values last", () => {
    expect(sortRows(rows, "spi asc", columns).map((r) => r.spi)).toEqual([0.7, 0.9, 1.1, null]);
    expect(sortRows(rows, "spi desc", columns).map((r) => r.spi)).toEqual([1.1, 0.9, 0.7, null]);
    expect(sortRows(rows, "name asc", columns).map((r) => r.name)).toEqual(["Nhà 9", "Nhà 10", "Nhà A", "Nhà b"]);
    expect(sortRows(rows, "health asc", columns).map((r) => r.health)).toEqual(["Đỏ", "Đỏ", "Vàng", "Xanh"]);
    expect(sortRows(rows, "", columns)).toBe(rows);
    expect(sortRows(rows, "unknown asc", columns)).toBe(rows);
  });
  it("a click sorts up, the next one down", () => {
    expect(nextSort("", "spi")).toBe("spi asc");
    expect(nextSort("spi asc", "spi")).toBe("spi desc");
    expect(nextSort("spi desc", "spi")).toBe("spi asc");
    expect(nextSort("spi desc", "name")).toBe("name asc");
  });
});

describe("forms and drawers", () => {
  it("a drawer has three sizes and an exact width still wins", async () => {
    const wrapper = mountIt(Drawer, { props: { open: true, title: "Sửa", size: "lg" }, slots: { default: "<p>x</p>", footer: "<button>Lưu</button>" } });
    const panel = () => document.querySelector('[role="dialog"] section');
    expect(panel().style.width).toBe("720px");
    expect(panel().dataset.size).toBe("lg");
    await wrapper.setProps({ size: "sm" });
    expect(panel().style.width).toBe("440px");
    await wrapper.setProps({ width: "500px" });
    expect(panel().style.width).toBe("500px");
    expect(document.querySelector('[role="dialog"] footer').textContent).toContain("Lưu");
  });

  it("a field says it is required, and its error or help is read with it", async () => {
    const field = { fieldname: "code", label: "Mã", fieldtype: "Data", reqd: 1, description: "Viết liền, không dấu" };
    const wrapper = mountIt(FieldInput, { props: { field, modelValue: "" } });
    const input = () => wrapper.find("#f-code");
    expect(wrapper.find("label").text()).toBe("Mã *");
    expect(input().attributes("aria-required")).toBe("true");
    expect(input().attributes("aria-invalid")).toBeUndefined();
    expect(input().attributes("aria-describedby")).toBe("f-code-msg");
    expect(wrapper.find("#f-code-msg").text()).toBe("Viết liền, không dấu");
    await wrapper.setProps({ error: "Mã đã có" });
    expect(input().attributes("aria-invalid")).toBe("true");
    expect(wrapper.find("#f-code-msg").text()).toBe("Mã đã có");
    expect(wrapper.find("#f-code-msg").attributes("role")).toBe("alert");
    await wrapper.setProps({ field: { ...field, reqd: 0, description: "" }, error: "" });
    expect(input().attributes("aria-describedby")).toBeUndefined();
    expect(input().attributes("aria-required")).toBeUndefined();
  });

  it("keeps a section's columns, and lets wide fields take the whole row", () => {
    const meta = {
      doctype: "X", name_field: "code", layout: [
        { title: "Chung", columns: [["code", "title"], ["kind"]] },
        { title: "Chi tiết", columns: [["qty", "note", "uom"]] },
      ],
      fields: [
        { fieldname: "code", label: "Mã", fieldtype: "Data" }, { fieldname: "title", label: "Tên", fieldtype: "Data" },
        { fieldname: "kind", label: "Loại", fieldtype: "Select", options: "\nA\nB" }, { fieldname: "qty", label: "Số lượng", fieldtype: "Float" },
        { fieldname: "note", label: "Ghi chú", fieldtype: "Small Text" }, { fieldname: "uom", label: "Đơn vị", fieldtype: "Data", depends_on: "qty" },
      ],
    };
    const record = { code: "", title: "", kind: "", qty: null, note: "", uom: "" };
    const wrapper = mountIt(FormRenderer, { props: { meta, record } });
    const [first, second] = wrapper.findAll(".form-grid");
    expect(first.findAll(":scope > div").length).toBe(2);           // the DocType's two columns, each a stack
    expect(first.findAll(":scope > div")[0].find("#f-title").exists()).toBe(true);
    expect(second.find("#f-note").element.closest(".form-wide")).not.toBeNull();
    expect(second.find("#f-qty").element.closest(".form-wide")).toBeNull();
    expect(second.find("#f-uom").exists()).toBe(false);              // depends_on not met
  });

  it("colours a document and its versions from the tone module", () => {
    expect(badgeClass("Đã duyệt", "document")).toBe("badge badge-success");
    expect(badgeClass("Nháp", "document")).toBe("badge badge-warning");
    expect(badgeClass("Thay thế", "document")).toBe("badge badge-muted");
  });
});
