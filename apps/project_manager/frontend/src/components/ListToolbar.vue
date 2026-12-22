<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { debounce } from "../lib/format.js";
import { deleteView, saveView, savedViews } from "../lib/table.js";
import FilterForm from "./FilterForm.vue";
import Icon from "./Icon.vue";

// The row above a list (M13 U4): a search that waits for the typing to stop, the filters in a "Bộ lọc" panel (the
// same inputs as the report filters) shown as chips once set, the views a person saved (search + filters, this
// browser), reload, and file exports. Other controls of the screen go in the default slot, actions on the right in
// the `actions` slot.
//
// Filters: specs as reports declare them ({ fieldname, label, fieldtype, options, depends }); v-model holds their values.
// The panel edits a draft: nothing changes until "Áp dụng". `apply` follows every change of the filters or the view.
const props = defineProps({
  search: { type: String, default: "" },
  placeholder: { type: String, default: "Tìm…" },
  searchLabel: { type: String, default: "Tìm" },
  noSearch: { type: Boolean, default: false },
  filters: { type: Array, default: () => [] },
  modelValue: { type: Object, default: () => ({}) },
  views: { type: String, default: "" },
  reload: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  exports: { type: Array, default: () => [] },
});
const emit = defineEmits(["update:search", "update:modelValue", "apply", "reload"]);

// --- search ----------------------------------------------------------------------------------------------------------
const text = ref(props.search);
watch(() => props.search, (value) => {
  if (value !== text.value) text.value = value;
});
const emitSearch = debounce((value) => emit("update:search", value), 300);
function onType(event) {
  text.value = event.target.value;
  emitSearch(text.value);
}

// --- filters ---------------------------------------------------------------------------------------------------------
const isSet = (value) => value !== undefined && value !== null && value !== "" && value !== 0 && value !== false;
const active = computed(() => props.filters.filter((spec) => isSet(props.modelValue[spec.fieldname])));
const chipText = (spec) => (spec.fieldtype === "Check" ? spec.label : `${spec.label}: ${props.modelValue[spec.fieldname]}`);
const blank = () => Object.fromEntries(props.filters.map((spec) => [spec.fieldname, spec.fieldtype === "Check" ? 0 : ""]));

function commit(values) {
  emit("update:modelValue", values);
  emit("apply", values);
}
function drop(spec) {
  commit({ ...props.modelValue, [spec.fieldname]: spec.fieldtype === "Check" ? 0 : "" });
}

const panel = ref(null);
const panelOpen = ref(false);
const draft = ref({});
function openPanel() {
  draft.value = { ...blank(), ...props.modelValue };
  panelOpen.value = !panelOpen.value;
  viewsOpen.value = false;
}
function applyDraft() {
  panelOpen.value = false;
  commit({ ...draft.value });
}
function resetDraft() {
  panelOpen.value = false;
  commit(blank());
}

// --- saved views -----------------------------------------------------------------------------------------------------
const viewsBox = ref(null);
const viewsOpen = ref(false);
const viewList = ref(props.views ? savedViews(props.views) : []);
const viewName = ref("");
function toggleViews() {
  viewsOpen.value = !viewsOpen.value;
  panelOpen.value = false;
}
function useView(view) {
  viewsOpen.value = false;
  text.value = view.search || "";
  emitSearch.cancel();
  emit("update:search", text.value);
  commit({ ...blank(), ...view.filters });
}
function keepView() {
  viewList.value = saveView(props.views, viewName.value, { search: text.value, filters: props.modelValue });
  viewName.value = "";
}
function forget(view) {
  viewList.value = deleteView(props.views, view.name);
}

// --- closing the panels ----------------------------------------------------------------------------------------------
function onOutside(event) {
  if (panelOpen.value && panel.value && !panel.value.contains(event.target)) panelOpen.value = false;
  if (viewsOpen.value && viewsBox.value && !viewsBox.value.contains(event.target)) viewsOpen.value = false;
}
function onEscape(event) {
  if (event.key === "Escape") panelOpen.value = viewsOpen.value = false;
}
watch(() => panelOpen.value || viewsOpen.value, (open) => {
  const method = open ? "addEventListener" : "removeEventListener";
  document[method]("mousedown", onOutside);
  document[method]("keydown", onEscape);
});
onBeforeUnmount(() => {
  emitSearch.cancel();
  document.removeEventListener("mousedown", onOutside);
  document.removeEventListener("keydown", onEscape);
});
</script>

<template>
  <div class="mb-4 space-y-2" data-list-toolbar>
    <div class="flex flex-wrap items-center gap-2">
      <div v-if="!noSearch" class="relative w-full sm:w-72">
        <Icon name="search" :size="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
        <input class="input pl-9" type="search" :value="text" :placeholder="placeholder" :aria-label="searchLabel" @input="onType" />
      </div>
      <slot />
      <div v-if="filters.length" ref="panel" class="relative">
        <button class="btn" type="button" :aria-expanded="panelOpen" aria-haspopup="dialog" @click="openPanel">
          <Icon name="sliders" :size="15" /> Bộ lọc
          <span v-if="active.length" class="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-on-primary">{{ active.length }}</span>
        </button>
        <div v-if="panelOpen" class="popover" role="dialog" aria-label="Bộ lọc">
          <FilterForm v-model="draft" :filters="filters" submit-label="Áp dụng" @submit="applyDraft" @reset="resetDraft" />
        </div>
      </div>
      <div v-if="views" ref="viewsBox" class="relative">
        <button class="btn" type="button" :aria-expanded="viewsOpen" @click="toggleViews"><Icon name="bookmark" :size="15" /> Chế độ xem</button>
        <div v-if="viewsOpen" class="popover !w-72" role="dialog" aria-label="Chế độ xem đã lưu">
          <ul v-if="viewList.length" class="m-0 mb-3 list-none space-y-1 p-0">
            <li v-for="view in viewList" :key="view.name" class="flex items-center gap-1">
              <button class="btn btn-ghost btn-sm flex-1 justify-start" type="button" @click="useView(view)">{{ view.name }}</button>
              <button class="btn btn-ghost btn-icon btn-sm" type="button" :aria-label="`Xóa chế độ xem ${view.name}`" @click="forget(view)"><Icon name="x" :size="14" /></button>
            </li>
          </ul>
          <p v-else class="m-0 mb-3 text-sm text-ink-muted">Chưa lưu chế độ xem nào.</p>
          <form class="flex gap-2" @submit.prevent="keepView">
            <input v-model="viewName" class="input" maxlength="60" placeholder="Tên chế độ xem" aria-label="Tên chế độ xem" />
            <button class="btn btn-primary" type="submit" :disabled="!viewName.trim()">Lưu</button>
          </form>
        </div>
      </div>
      <div class="ml-auto flex flex-wrap items-center gap-2">
        <slot name="actions" />
        <a v-for="item in exports" :key="item.href" class="btn" :href="item.href" :download="item.download || undefined">
          <Icon :name="item.icon || 'download'" :size="15" /> {{ item.label }}
        </a>
        <button v-if="reload" class="btn btn-icon" type="button" aria-label="Tải lại" :disabled="loading" @click="emit('reload')">
          <Icon name="refresh-cw" :size="15" :spin="loading" />
        </button>
      </div>
    </div>
    <div v-if="active.length" class="flex flex-wrap items-center gap-1.5" aria-label="Bộ lọc đang dùng" role="group">
      <span v-for="spec in active" :key="spec.fieldname" class="chip">
        {{ chipText(spec) }}
        <button type="button" :aria-label="`Bỏ lọc ${spec.label}`" @click="drop(spec)"><Icon name="x" :size="12" /></button>
      </span>
      <button v-if="active.length > 1" class="btn btn-ghost btn-sm" type="button" @click="commit(blank())">Xóa tất cả</button>
    </div>
  </div>
</template>
