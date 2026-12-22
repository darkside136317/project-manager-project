import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, reactive } from "vue";

vi.mock("../src/lib/api.js", () => ({
  api: { get: vi.fn(), save: vi.fn(), brand: vi.fn(), uploadImage: vi.fn(), linkSearch: vi.fn() },
  call: vi.fn(),
}));

import BrandPreview from "../src/components/BrandPreview.vue";
import FieldInput from "../src/components/FieldInput.vue";
import ImageInput from "../src/components/ImageInput.vue";
import { api } from "../src/lib/api.js";
import { applyBrand, brand, css, DEFAULT_PRIMARY, endPreview, logoFor, mix, monogram, palette, previewBrand, validHex } from "../src/lib/brand.js";
import { contrast } from "../src/lib/color.js";
import SettingsPage from "../src/pages/SettingsPage.vue";

// The same colours and values as tests/test_branding.py: the browser and the server must agree.
const REFERENCE = {
  "#1d4ed8": [{ primary: "#1d4ed8", hover: "#1942b8", soft: "#edf1fc", on: "#ffffff" },
    { primary: "#809ce9", hover: "#99b0ed", soft: "#273451", on: "#0b1220" }, false],
  "#f59e0b": [{ primary: "#935f07", hover: "#7d5106", soft: "#f6f2eb", on: "#ffffff" },
    { primary: "#f59e0b", hover: "#f7b13c", soft: "#3f3425", on: "#0b1220" }, true],
  "#e11d48": [{ primary: "#cf1b42", hover: "#b01738", soft: "#fbedf0", on: "#ffffff" },
    { primary: "#ed7791", hover: "#f192a7", soft: "#3d2d3f", on: "#0b1220" }, true],
  "#ffffff": [{ primary: "#707070", hover: "#5f5f5f", soft: "#f4f4f4", on: "#ffffff" },
    { primary: "#ffffff", hover: "#ffffff", soft: "#414855", on: "#0b1220" }, true],
};

function resetHead() {
  document.head.innerHTML = '<meta name="theme-color" content="#1d4ed8">';
}

describe("brand palette", () => {
  it("matches the server for the reference colours", () => {
    for (const [colour, [light, dark, adjusted]] of Object.entries(REFERENCE)) {
      expect(palette(colour)).toEqual({ light, dark, adjusted });
    }
  });

  it("keeps text readable whatever the colour", () => {
    let seed = 7;
    const next = () => (seed = (seed * 16807) % 2147483647) % 256;
    const colours = ["#000000", "#ffff00", "#00ffff"];
    for (let i = 0; i < 200; i += 1) colours.push("#" + [next(), next(), next()].map((c) => c.toString(16).padStart(2, "0")).join(""));
    for (const colour of colours) {
      const { light, dark } = palette(colour);
      expect(contrast(light.on, light.primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(light.primary, light.soft)).toBeGreaterThanOrEqual(4.5);
      for (const surface of ["#111a2b", "#0b1220", dark.soft]) expect(contrast(dark.primary, surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("rounds halves up like the server", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
  });

  it("builds CSS from checked colours only", () => {
    expect(css("red;}body{display:none", "url(x)")).toBe("");
    expect(css("#0F766E", "")).toMatch(/^:root\{--pm-primary:#0f766e;/);
    expect(css("", "#16a34a")).toBe(":root{--pm-accent:#16a34a;--pm-accent-soft:#e8f6ed}");
    expect(validHex("#12345")).toBe(false);
  });

  it("makes a monogram without the legal opening", () => {
    expect(monogram({ name: "Công ty Cổ phần Xây dựng Hoa Sen", short: "Xây dựng Hoa" })).toBe("XS");
    expect(monogram({ name: "Công ty TNHH Một thành viên An Phát", short: "" })).toBe("AP");
    expect(monogram({ name: "Công ty Cổ phần Xây dựng Hoa Sen", short: "Hoa Sen", short_custom: true })).toBe("HS");
    expect(monogram({ name: "Công ty", short: "" })).toBe("CT");
    expect(monogram({ name: "Sở", short: "" })).toBe("SỞ");
  });
});

describe("brand on the page", () => {
  beforeEach(resetHead);
  afterEach(() => applyBrand({ name: "Quản lý dự án", logo: "", logo_dark: "", color: DEFAULT_PRIMARY, css: "" }));

  it("previews colours, then puts the saved brand back", () => {
    applyBrand({ name: "Hoa Sen", color: "#0f766e", css: css("#0f766e") });
    const style = document.getElementById("pm-brand");
    expect(style.textContent).toBe(css("#0f766e"));
    expect(brand.name).toBe("Hoa Sen");
    previewBrand("#e11d48", "");
    expect(style.textContent).toBe(css("#e11d48", ""));
    expect(document.querySelector('meta[name="theme-color"]').getAttribute("content")).toBe("#cf1b42");
    endPreview();
    expect(style.textContent).toBe(css("#0f766e"));
    expect(document.querySelector('meta[name="theme-color"]').getAttribute("content")).toBe("#0f766e");
  });

  it("picks the logo for the theme", () => {
    applyBrand({ logo: "/files/logo.png", logo_dark: "" });
    expect(logoFor("dark")).toBe("/files/logo.png");
    applyBrand({ logo_dark: "/files/logo-dark.png" });
    expect(logoFor("dark")).toBe("/files/logo-dark.png");
    expect(logoFor("light")).toBe("/files/logo.png");
  });
});

describe("colour and image fields", () => {
  it("edits a colour by picker or by text", async () => {
    const field = { fieldname: "brand_color", fieldtype: "Color", label: "Màu chủ đạo" };
    const wrapper = mount(FieldInput, { props: { field, modelValue: "#0f766e" } });
    expect(wrapper.find('input[type="color"]').element.value).toBe("#0f766e");
    await wrapper.find("#f-brand_color").setValue(" #123456 ");
    expect(wrapper.emitted("update:modelValue").at(-1)).toEqual(["#123456"]);
    await wrapper.find('button[aria-label="Bỏ màu chủ đạo"]').trigger("click");
    expect(wrapper.emitted("update:modelValue").at(-1)).toEqual([""]);
  });

  it("uploads a picture onto the record and hands back its address", async () => {
    api.uploadImage.mockResolvedValue({ file_url: "/files/logo.png" });
    const wrapper = mount(ImageInput, { props: { inputId: "f-logo", fieldname: "logo", doctype: "PM Settings", docname: "PM Settings" } });
    const input = wrapper.find('input[type="file"]');
    const file = new File([new Uint8Array(10)], "logo.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file], configurable: true });
    await input.trigger("change");
    await flushPromises();
    const form = api.uploadImage.mock.calls[0][0];
    expect([form.get("doctype"), form.get("name"), form.get("fieldname")]).toEqual(["PM Settings", "PM Settings", "logo"]);
    expect(wrapper.emitted("update:modelValue")[0]).toEqual(["/files/logo.png"]);
  });

  it("refuses an SVG before sending it, and waits for a saved record", async () => {
    api.uploadImage.mockClear();
    const wrapper = mount(ImageInput, { props: { inputId: "f-logo", fieldname: "logo", doctype: "PM Settings", docname: "PM Settings" } });
    const input = wrapper.find('input[type="file"]');
    Object.defineProperty(input.element, "files", { value: [new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" })], configurable: true });
    await input.trigger("change");
    expect(api.uploadImage).not.toHaveBeenCalled();
    expect(wrapper.find('[role="alert"]').text()).toContain("PNG, JPG hoặc WebP");
    const unsaved = mount(ImageInput, { props: { inputId: "f-logo", fieldname: "logo", doctype: "X", docname: "" } });
    expect(unsaved.find('input[type="file"]').exists()).toBe(false);
    expect(unsaved.text()).toContain("Lưu bản ghi trước");
  });
});

describe("brand preview", () => {
  it("warns when the colour is made darker, and offers the defaults", async () => {
    const record = reactive({ brand_color: "#f59e0b", brand_name: "Hoa Sen" });
    const wrapper = mount(BrandPreview, { props: { record, canReset: true } });
    expect(wrapper.find("[data-brand-adjusted]").text()).toContain("#935f07");
    record.brand_color = "#1d4ed8";
    await nextTick();
    expect(wrapper.find("[data-brand-adjusted]").exists()).toBe(false);
    record.brand_color = "xanh";
    await nextTick();
    expect(wrapper.find('[role="alert"]').text()).toContain("#RRGGBB");
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("reset")).toHaveLength(1);
  });
});

describe("settings screen of the brand", () => {
  const meta = {
    doctype: "PM Settings", label: "Thiết lập hệ thống", name_field: null, permissions: { write: true },
    fields: [
      { fieldname: "brand_name", fieldtype: "Data", label: "Tên hiển thị" },
      { fieldname: "brand_color", fieldtype: "Color", label: "Màu chủ đạo" },
    ],
    layout: [{ title: "Nhận diện thương hiệu", columns: [["brand_name", "brand_color"]] }],
  };

  beforeEach(resetHead);

  it("shows the colour on the page while editing, and applies the saved brand", async () => {
    api.get.mockResolvedValue({ name: "PM Settings", brand_name: "", brand_color: "" });
    api.save.mockResolvedValue({ name: "PM Settings", brand_name: "Hoa Sen", brand_color: "#0f766e" });
    api.brand.mockResolvedValue({ name: "Hoa Sen", color: "#0f766e", css: css("#0f766e") });
    const wrapper = mount(SettingsPage, { props: { meta } });
    await flushPromises();
    expect(wrapper.find("[data-brand-preview]").exists()).toBe(true);
    await wrapper.find("#f-brand_color").setValue("#e11d48");
    await nextTick();
    expect(document.getElementById("pm-brand").textContent).toBe(css("#e11d48"));
    await wrapper.find("#f-brand_name").setValue("Hoa Sen");
    await wrapper.findAll("button").find((b) => b.text().includes("Lưu thiết lập")).trigger("click");
    await flushPromises();
    expect(api.save).toHaveBeenCalled();
    expect(brand.name).toBe("Hoa Sen");
    expect(document.getElementById("pm-brand").textContent).toBe(css("#0f766e"));
    wrapper.unmount();
  });

  it("puts the saved brand back when leaving without saving", async () => {
    applyBrand({ name: "Hoa Sen", color: "#0f766e", css: css("#0f766e") });
    api.get.mockResolvedValue({ name: "PM Settings", brand_name: "", brand_color: "#0f766e" });
    const wrapper = mount(SettingsPage, { props: { meta } });
    await flushPromises();
    await wrapper.find("#f-brand_color").setValue("#7c3aed");
    await nextTick();
    expect(document.getElementById("pm-brand").textContent).toBe(css("#7c3aed"));
    wrapper.unmount();
    expect(document.getElementById("pm-brand").textContent).toBe(css("#0f766e"));
  });
});
