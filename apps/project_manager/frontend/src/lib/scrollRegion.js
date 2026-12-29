// v-scroll-region (M13 U7): a box whose content is wider (or taller) than itself, such as a wide table on a phone,
// must be reachable with the keyboard so it can be scrolled with the arrow keys (WCAG 2.1.1; axe
// "scrollable-region-focusable"). While it scrolls it becomes a tab stop named for screen readers; when everything
// fits it is left alone, so it does not add a useless tab stop on a wide screen.
//   <div class="table-wrap" v-scroll-region>            default name "Bảng, cuộn để xem thêm"
//   <div v-scroll-region="'Lịch đặt máy'">               a name of its own
// A box already named (aria-label, aria-labelledby) keeps its name. Import it in the component (`import
// { vScrollRegion } from "@pm/lib/scrollRegion.js"`): <script setup> registers it, in the app and in tests alike.
const DEFAULT_NAME = "Bảng, cuộn để xem thêm";

function scrolls(el) {
  const style = getComputedStyle(el);
  const sideways = el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(style.overflowX);
  const down = el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(style.overflowY);
  return sideways || down;
}

function apply(el) {
  const state = el._scrollRegion;
  const on = scrolls(el);
  if (on === state.on) return;
  state.on = on;
  if (on) {
    el.tabIndex = 0;
    if (!el.getAttribute("role") && el.tagName !== "SECTION") el.setAttribute("role", "region");
    if (!el.hasAttribute("aria-label") && !el.hasAttribute("aria-labelledby")) {
      el.setAttribute("aria-label", state.name);
      state.named = true;
    }
    el.dataset.scrollRegion = "";
  } else {
    el.removeAttribute("tabindex");
    if (el.getAttribute("role") === "region") el.removeAttribute("role");
    if (state.named) el.removeAttribute("aria-label");
    state.named = false;
    delete el.dataset.scrollRegion;
  }
}

export const vScrollRegion = {
  mounted(el, binding) {
    el._scrollRegion = { on: null, named: false, name: binding.value || DEFAULT_NAME };
    apply(el);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => apply(el));
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    el._scrollRegion.observer = observer;
  },
  updated(el) {
    // the content changed (rows loaded, a column shown): watch the new first child too
    const state = el._scrollRegion;
    if (state.observer && el.firstElementChild && state.child !== el.firstElementChild) {
      state.child = el.firstElementChild;
      state.observer.observe(el.firstElementChild);
    }
    apply(el);
  },
  unmounted(el) {
    el._scrollRegion?.observer?.disconnect();
  },
};
