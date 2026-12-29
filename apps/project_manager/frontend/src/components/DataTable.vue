<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { alignOf, cellText, hiddenColumns, initials, metaColumns, PHONE, saveHiddenColumns, useMedia, valueOf } from "../lib/table.js";
import EmptyState from "./EmptyState.vue";
import Icon from "./Icon.vue";
import ProgressBar from "./ProgressBar.vue";
import StatusBadge from "./StatusBadge.vue";
import { vScrollRegion } from "../lib/scrollRegion.js";

// The app's one table (M13 U4). Columns are typed (lib/table.js); a DocType's list meta still works (MasterList).
// Header stays in view while the rows scroll; rows may be picked for an action on several at once; a person may hide
// columns (remembered per table when `storageKey` is given); a footer row adds up; below 640 px the rows become cards
// of "label: value". Only one of table or cards is in the page at a time, so the row attributes (data-*) are unique.
//
// Slots: cell-<key> { row, value, column } draws a cell (in the table and in the card), bulk { selected, clear } holds
// the actions on the picked rows, empty is under the empty state, actions { row } is a last cell of row actions.
const props = defineProps({
  columns: { type: Array, default: null },
  meta: { type: Object, default: null },
  rows: { type: Array, default: () => [] },
  rowKey: { type: [String, Function], default: "name" },
  label: { type: String, default: "" },
  loading: { type: Boolean, default: false },
  error: { type: String, default: "" },
  sort: { type: String, default: null },
  clickable: { type: Boolean, default: false },
  selectable: { type: Boolean, default: false },
  selected: { type: Array, default: () => [] },
  storageKey: { type: String, default: "" },
  compact: { type: Boolean, default: false }, // a small table inside a card: a smaller empty state
  totals: { type: Object, default: null },
  totalsLabel: { type: String, default: "Cộng" },
  stickyFirst: { type: Boolean, default: false },
  scroll: { type: Boolean, default: true },
  cards: { type: String, default: "auto" }, // auto | always | never
  rowAttrs: { type: Function, default: null },
  rowClass: { type: Function, default: null },
  rowLabel: { type: Function, default: null },
  emptyIcon: { type: String, default: "inbox" },
  emptyTitle: { type: String, default: "Chưa có dữ liệu" },
  emptyText: { type: String, default: "" },
  skeletonRows: { type: Number, default: 5 },
});
const emit = defineEmits(["open", "sort", "update:selected"]);
const slots = defineSlots();

const all = computed(() => props.columns || (props.meta ? metaColumns(props.meta) : []));
const hidden = ref(props.storageKey ? hiddenColumns(props.storageKey, all.value) : all.value.filter((c) => c.hidden).map((c) => c.key));
const canHide = (column, index) => !column.fixed && index > 0;
const hideable = computed(() => all.value.filter(canHide));
const shown = computed(() => all.value.filter((column, index) => !canHide(column, index) || !hidden.value.includes(column.key)));

function toggleColumn(key) {
  hidden.value = hidden.value.includes(key) ? hidden.value.filter((k) => k !== key) : [...hidden.value, key];
  if (props.storageKey) saveHiddenColumns(props.storageKey, hidden.value);
}

const phone = useMedia(PHONE);
const asCards = computed(() => props.cards === "always" || (props.cards === "auto" && phone.value));

const keyOf = (row) => (typeof props.rowKey === "function" ? props.rowKey(row) : row[props.rowKey]);
const attrsOf = (row) => (props.rowAttrs ? props.rowAttrs(row) : {});
const titleOf = (row) => (props.rowLabel ? props.rowLabel(row) : cellText(shown.value[0] || {}, valueOf(shown.value[0] || {}, row), row));
const isSortable = (column) => props.sort !== null && column.sortable !== false;
const sortedBy = (column) => (props.sort || "").split(" ")[0] === column.key;
const ariaSort = (column) => (!sortedBy(column) ? "none" : props.sort.endsWith("asc") ? "ascending" : "descending");

// --- picking rows ----------------------------------------------------------------------------------------------------
const keys = computed(() => props.rows.map(keyOf));
const picked = computed(() => new Set(props.selected));
const allPicked = computed(() => keys.value.length > 0 && keys.value.every((k) => picked.value.has(k)));
const somePicked = computed(() => !allPicked.value && keys.value.some((k) => picked.value.has(k)));
function pick(row, on) {
  const key = keyOf(row);
  emit("update:selected", on ? [...new Set([...props.selected, key])] : props.selected.filter((k) => k !== key));
}
function pickAll(on) {
  const here = new Set(keys.value);
  emit("update:selected", on ? [...new Set([...props.selected, ...keys.value])] : props.selected.filter((k) => !here.has(k)));
}
const clear = () => emit("update:selected", []);

// --- the column menu -------------------------------------------------------------------------------------------------
const menuOpen = ref(false);
const menu = ref(null);
function onOutside(event) {
  if (menu.value && !menu.value.contains(event.target)) menuOpen.value = false;
}
function onEscape(event) {
  if (event.key === "Escape") menuOpen.value = false;
}
watch(menuOpen, (open) => {
  const method = open ? "addEventListener" : "removeEventListener";
  document[method]("mousedown", onOutside);
  document[method]("keydown", onEscape);
});
onBeforeUnmount(() => {
  document.removeEventListener("mousedown", onOutside);
  document.removeEventListener("keydown", onEscape);
});

// a link, button or box inside the row does its own thing
const INNER = "a, button, input, select, textarea, label";
function open(row, event) {
  if (!props.clickable || event?.target?.closest?.(INNER)) return;
  emit("open", row);
}
const hasActions = computed(() => Boolean(slots.actions));
const showMenu = computed(() => Boolean(props.storageKey) && hideable.value.length > 0);
const tailColumn = computed(() => props.clickable || hasActions.value || showMenu.value);
const empty = computed(() => !props.loading && !props.error && !props.rows.length);
const cardFields = computed(() => shown.value.slice(1).filter((c) => c.card !== false));
const filled = (value) => value !== null && value !== undefined && value !== "";
const NOWRAP = new Set(["date", "datetime", "money", "number", "percent"]);
const alignClass = (column) => [alignOf(column) === "right" ? "num" : alignOf(column) === "center" ? "text-center" : "",
  NOWRAP.has(column.type) ? "whitespace-nowrap" : ""];
const stickyClass = (index) => (props.stickyFirst && index === 0 ? "is-sticky" : "");
</script>

<template>
  <div class="data-table-v2">
    <div v-if="selectable && selected.length" class="bulk-bar" role="region" aria-label="Thao tác với các dòng đã chọn">
      <span class="text-sm font-medium">Đã chọn {{ selected.length }}</span>
      <slot name="bulk" :selected="selected" :clear="clear" />
      <button class="btn btn-ghost btn-sm ml-auto" type="button" @click="clear">Bỏ chọn</button>
    </div>

    <p v-if="error" class="m-0 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{{ error }}</p>

    <EmptyState v-else-if="empty" :icon="emptyIcon" :title="emptyTitle" :text="emptyText" :compact="compact"><slot v-if="$slots.empty" name="empty" /></EmptyState>

    <!-- phone: one card per row -->
    <ul v-else-if="asCards" class="data-cards" :aria-label="label || undefined" :aria-busy="loading">
      <template v-if="loading && !rows.length">
        <li v-for="n in 3" :key="`s${n}`" class="data-card" aria-hidden="true">
          <span class="skeleton w-2/3"></span><span class="skeleton mt-2 w-1/2"></span>
        </li>
      </template>
      <li v-for="row in rows" :key="keyOf(row)" class="data-card" :class="[{ 'is-clickable': clickable, 'is-picked': picked.has(keyOf(row)) }, rowClass?.(row)]"
          v-bind="attrsOf(row)" :tabindex="clickable ? 0 : undefined" @click="open(row, $event)" @keydown.enter.self="open(row)">
        <div class="flex items-start gap-2">
          <input v-if="selectable" class="mt-1" type="checkbox" :checked="picked.has(keyOf(row))" :aria-label="`Chọn ${titleOf(row)}`"
                 @click.stop @change="pick(row, $event.target.checked)" />
          <div class="min-w-0 flex-1 font-medium">
            <slot :name="`cell-${shown[0]?.key}`" :row="row" :value="valueOf(shown[0], row)" :column="shown[0]">{{ titleOf(row) }}</slot>
          </div>
          <Icon v-if="clickable" name="chevron-right" :size="16" class="mt-0.5 shrink-0 text-ink-subtle" />
        </div>
        <dl v-if="cardFields.length" class="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <template v-for="column in cardFields.filter((c) => filled(valueOf(c, row)))" :key="column.key">
            <dt class="text-ink-muted">{{ column.label }}</dt>
            <dd class="m-0 min-w-0 break-words">
              <slot :name="`cell-${column.key}`" :row="row" :value="valueOf(column, row)" :column="column">
                <StatusBadge v-if="column.type === 'status'" :value="valueOf(column, row)" :domain="column.tone" :label="column.format ? cellText(column, valueOf(column, row), row) : ''" />
                <template v-else>{{ cellText(column, valueOf(column, row), row) }}</template>
              </slot>
            </dd>
          </template>
        </dl>
        <div v-if="hasActions" class="mt-2 flex flex-wrap gap-2" @click.stop><slot name="actions" :row="row" /></div>
      </li>
      <li v-if="totals && rows.length" class="data-card data-card-total">
        <p class="m-0 font-semibold">{{ totalsLabel }}</p>
        <dl class="m-0 mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <template v-for="column in shown.filter((c) => c.key in totals)" :key="column.key">
            <dt class="text-ink-muted">{{ column.label }}</dt><dd class="m-0 num text-left font-semibold">{{ cellText(column, totals[column.key]) }}</dd>
          </template>
        </dl>
      </li>
    </ul>

    <!-- desktop: the table -->
    <div v-else v-scroll-region class="table-wrap" :class="{ 'table-scroll': scroll }">
      <table class="data-table" :aria-label="label || undefined" :aria-busy="loading">
        <thead>
          <tr>
            <th v-if="selectable" scope="col" class="w-10" :class="{ 'is-sticky': stickyFirst }">
              <input type="checkbox" aria-label="Chọn tất cả" :checked="allPicked" :indeterminate.prop="somePicked" :disabled="!rows.length"
                     @change="pickAll($event.target.checked)" />
            </th>
            <th v-for="(column, index) in shown" :key="column.key" scope="col" :class="[alignClass(column), stickyClass(index), column.headerClass]"
                :style="column.width || column.minWidth ? { width: column.width, minWidth: column.minWidth } : undefined" :aria-sort="isSortable(column) ? ariaSort(column) : undefined">
              <button v-if="isSortable(column)" class="th-sort" type="button" @click="emit('sort', column.key)">
                {{ column.label }}
                <Icon v-if="sortedBy(column)" :name="sort.endsWith('asc') ? 'arrow-up' : 'arrow-down'" :size="12" class="text-primary" />
              </button>
              <template v-else>{{ column.label }}</template>
            </th>
            <th v-if="tailColumn" scope="col" class="is-sticky-end text-right" :class="{ 'w-12': !hasActions }">
              <div v-if="showMenu" ref="menu" class="relative inline-block">
                <button class="btn btn-ghost btn-icon btn-sm" type="button" aria-label="Chọn cột hiển thị" :aria-expanded="menuOpen"
                        @click="menuOpen = !menuOpen"><Icon name="columns" :size="15" /></button>
                <div v-if="menuOpen" class="column-menu" role="group" aria-label="Cột hiển thị">
                  <label v-for="column in hideable" :key="column.key" class="flex items-center gap-2 whitespace-nowrap px-3 py-1.5 text-sm font-normal text-ink">
                    <input type="checkbox" :checked="!hidden.includes(column.key)" @change="toggleColumn(column.key)" /> {{ column.label }}
                  </label>
                </div>
              </div>
              <span v-else class="sr-only">{{ hasActions ? "Thao tác" : "Mở" }}</span>
            </th>
          </tr>
        </thead>
        <tbody :class="{ 'opacity-60': loading && rows.length }">
          <template v-if="loading && !rows.length">
            <tr v-for="n in skeletonRows" :key="`s${n}`" aria-hidden="true">
              <td v-if="selectable"></td>
              <td v-for="column in shown" :key="column.key"><span class="skeleton"></span></td>
              <td v-if="tailColumn"></td>
            </tr>
          </template>
          <tr v-for="row in rows" :key="keyOf(row)" :class="[{ 'is-clickable': clickable, 'is-picked': picked.has(keyOf(row)) }, rowClass?.(row)]"
              v-bind="attrsOf(row)" :tabindex="clickable ? 0 : undefined" @click="open(row, $event)" @keydown.enter.self="open(row)">
            <td v-if="selectable" :class="{ 'is-sticky': stickyFirst }" @click.stop>
              <input type="checkbox" :checked="picked.has(keyOf(row))" :aria-label="`Chọn ${titleOf(row)}`" @change="pick(row, $event.target.checked)" />
            </td>
            <td v-for="(column, index) in shown" :key="column.key" :class="[alignClass(column), stickyClass(index), index === 0 ? 'font-medium text-ink' : 'text-ink-soft', column.cellClass]">
              <slot :name="`cell-${column.key}`" :row="row" :value="valueOf(column, row)" :column="column">
                <StatusBadge v-if="column.type === 'status'" :value="valueOf(column, row)" :domain="column.tone" :label="column.format ? cellText(column, valueOf(column, row), row) : ''" />
                <span v-else-if="column.type === 'progress'" class="inline-flex items-center gap-2">
                  <ProgressBar class="w-20" :value="Number(valueOf(column, row)) || 0" :label="column.label" />
                  <span class="w-10">{{ cellText(column, valueOf(column, row), row) }}</span>
                </span>
                <span v-else-if="column.type === 'user' && valueOf(column, row)" class="inline-flex items-center gap-2 whitespace-nowrap">
                  <span class="avatar" aria-hidden="true">{{ initials(valueOf(column, row)) }}</span>{{ cellText(column, valueOf(column, row), row) }}
                </span>
                <span v-else-if="column.type === 'check'" class="badge" :class="valueOf(column, row) ? 'badge-success' : 'badge-muted'">{{ valueOf(column, row) ? "Có" : "Không" }}</span>
                <template v-else>{{ cellText(column, valueOf(column, row), row) }}</template>
              </slot>
            </td>
            <td v-if="tailColumn" class="is-sticky-end text-right text-ink-subtle" @click="hasActions && $event.stopPropagation()">
              <span v-if="hasActions" class="inline-flex justify-end gap-1 whitespace-nowrap"><slot name="actions" :row="row" /></span>
              <Icon v-else-if="clickable" name="chevron-right" :size="16" />
            </td>
          </tr>
        </tbody>
        <tfoot v-if="totals && rows.length">
          <tr>
            <td v-if="selectable"></td>
            <td v-for="(column, index) in shown" :key="column.key" :class="[alignClass(column), stickyClass(index)]">
              {{ column.key in totals ? cellText(column, totals[column.key]) : index === 0 ? totalsLabel : "" }}
            </td>
            <td v-if="tailColumn"></td>
          </tr>
        </tfoot>
      </table>
      <p v-if="!rows.length && loading" class="sr-only" role="status">Đang tải…</p>
    </div>
  </div>
</template>
