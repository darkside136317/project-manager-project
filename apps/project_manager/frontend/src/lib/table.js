import { onBeforeUnmount, ref } from "vue";
import { boot } from "./boot.js";
import { displayValue, formatDate, formatDateTime, formatNumber } from "./format.js";
import { readStored, writeStored } from "./storage.js";

// What a list screen shows besides drawing (M13 U4): the columns of DataTable and how a value reads in each type, the
// columns a person hid, the views a person saved, and whether the screen is narrow enough for cards.
//
// A column: { key, label, type, align, width, minWidth, hidden, fixed, sortable, tone, card, value(row), format(value, row),
//             cellClass, headerClass }
//   type: text (default), number, money, percent, date, datetime, status, user, progress, check
//   tone: the tone domain of a status (lib/tone.js); card: false to leave the column out of the phone card
//   hidden: hidden until the person shows it; fixed: never hidden (the first column is fixed)
export const TYPES = ["text", "number", "money", "percent", "date", "datetime", "status", "user", "progress", "check"];
const RIGHT = new Set(["number", "money", "percent", "progress"]);

const money = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export const alignOf = (column) => column.align || (RIGHT.has(column.type) ? "right" : "left");
export const valueOf = (column, row) => (column.value ? column.value(row) : row?.[column.key]);

/** The text of a value in its column (status, user, progress and check cells draw more around it). */
export function cellText(column, value, row = {}) {
  if (column.format) return column.format(value, row) ?? "";
  if (value === null || value === undefined || value === "") return "";
  switch (column.type) {
    case "number":
      return formatNumber(value);
    case "money":
      return money.format(Math.round(Number(value) || 0));
    case "percent":
    case "progress":
      return `${percent.format(Number(value) || 0)}%`;
    case "date":
      return formatDate(value);
    case "datetime":
      return formatDateTime(value);
    case "check":
      return value ? "Có" : "Không";
    default:
      return String(value);
  }
}

/** Rows sorted on the client by "<key> asc|desc" (lists the server sends whole); empty values last, Vietnamese order. */
export function sortRows(rows, sort, columns) {
  const [key, direction] = String(sort || "").split(" ");
  const column = columns.find((c) => c.key === key);
  if (!column) return rows;
  const sign = direction === "desc" ? -1 : 1;
  const empty = (v) => v === null || v === undefined || v === "";
  return [...rows].sort((a, b) => {
    const x = valueOf(column, a);
    const y = valueOf(column, b);
    if (empty(x) || empty(y)) return empty(x) === empty(y) ? 0 : empty(x) ? 1 : -1;
    if (typeof x === "number" && typeof y === "number") return (x - y) * sign;
    return String(x).localeCompare(String(y), "vi", { numeric: true }) * sign;
  });
}

/** The next sort after a click on a column's header: ascending first, then descending. */
export const nextSort = (sort, key) => (sort === `${key} asc` ? `${key} desc` : `${key} asc`);

/** The letters of a person's avatar: "Trần Quản Lý" -> "TL". */
export function initials(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return `${first}${last}`.toUpperCase();
}

// --- the columns of a registered DocType (MasterList) ---------------------------------------------------------------
const FIELD_TYPES = { Int: "number", Float: "number", Currency: "money", Percent: "percent", Date: "date", Datetime: "datetime", Check: "check" };

/** Columns from a DocType's list meta; the first is the record's title. */
export function metaColumns(meta) {
  const fields = meta.columns?.length
    ? meta.columns
    : (meta.list_fields || []).map((name) => {
        const field = (meta.fields || []).find((f) => f.fieldname === name) || {};
        return { fieldname: name, label: field.label || name, fieldtype: field.fieldtype || "Data" };
      });
  return fields.map((field) => {
    const status = field.fieldtype === "Select" && /status$/.test(field.fieldname);
    const type = status ? "status" : FIELD_TYPES[field.fieldtype] || "text";
    const column = { key: field.fieldname, label: field.label || field.fieldname, type };
    if (type === "text" || type === "number") column.format = (value) => displayValue(field, value);
    return column;
  });
}

// --- columns a person hid, per table ---------------------------------------------------------------------------------
const who = () => boot.user?.name || "guest";
const columnsKey = (table) => `pm-cols:${who()}:${table}`;

export const hiddenColumns = (table, columns) =>
  readStored(columnsKey(table), null) ?? columns.filter((c) => c.hidden).map((c) => c.key);

export function saveHiddenColumns(table, keys) {
  writeStored(columnsKey(table), [...new Set(keys)]);
}

// --- views a person saved, per list (ListToolbar) --------------------------------------------------------------------
const viewsKey = (list) => `pm-views:${who()}:${list}`;
export const VIEW_LIMIT = 12;

export const savedViews = (list) => {
  const views = readStored(viewsKey(list), []);
  return Array.isArray(views) ? views.filter((v) => v && typeof v.name === "string") : [];
};

/** Keep the current search and filters under a name (the same name replaces); newest first, at most VIEW_LIMIT. */
export function saveView(list, name, state) {
  const label = String(name || "").trim();
  if (!label) return savedViews(list);
  const views = [{ name: label, search: state.search || "", filters: { ...(state.filters || {}) } },
    ...savedViews(list).filter((v) => v.name !== label)].slice(0, VIEW_LIMIT);
  writeStored(viewsKey(list), views);
  return views;
}

export function deleteView(list, name) {
  const views = savedViews(list).filter((v) => v.name !== name);
  writeStored(viewsKey(list), views.length ? views : null);
  return views;
}

// --- narrow screens --------------------------------------------------------------------------------------------------
export const PHONE = "(max-width: 639px)";

/** Whether a media query matches now, kept up to date (false where there is no matchMedia, as in tests). */
export function useMedia(query) {
  const matches = ref(false);
  if (typeof window === "undefined" || !window.matchMedia) return matches;
  const list = window.matchMedia(query);
  matches.value = list.matches;
  const update = (event) => {
    matches.value = event.matches;
  };
  list.addEventListener?.("change", update);
  onBeforeUnmount(() => list.removeEventListener?.("change", update));
  return matches;
}
