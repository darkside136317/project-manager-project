import { computed, ref } from "vue";
import { api } from "./api.js";
import { boot } from "./boot.js";
import { readStored, writeStored } from "./storage.js";

// The app's frame (M13 U3): the projects a person pinned to the sidebar (kept on the server, follows the person), the
// projects and tasks opened lately (this browser), the sidebar folded to icons, its open groups, and the breadcrumb.
const RECENT_KEY = "pm-recent";
const FOLDED_KEY = "pm-sidebar-folded";
const OPEN_KEY = "pm-nav-open";
export const PIN_LIMIT = 5; // services/projects.py PIN_LIMIT
export const RECENT_LIMIT = 8;
const KINDS = new Set(["project", "task"]);

const read = readStored;
const write = writeStored;

// --- badges ----------------------------------------------------------------------------------------------------------
// boot.nav counts at start-up; a screen that reads a fresher count (the home page, "Chờ tôi duyệt") puts it here.
export const APPROVALS_ROUTE = "/pm/cho-duyet";
export const ALERTS_ROUTE = "/pm/canh-bao";
export const badges = ref({});
export function setBadge(route, count) {
  badges.value = { ...badges.value, [route]: Math.max(0, Number(count) || 0) };
}
export const badgeOf = (item) => (item.route in badges.value ? badges.value[item.route] : Number(item.badge || 0));

// --- pinned projects ---------------------------------------------------------------------------------------------------
export const pinned = ref(Array.isArray(boot.pinned) ? [...boot.pinned] : []);
export const isPinned = (name) => pinned.value.some((row) => row.name === name);

/** Pin or unpin a project; the server keeps the list (and refuses a sixth pin). */
export async function setPinned(name, value) {
  pinned.value = await api.projects.setPin(name, value);
  return pinned.value;
}

// --- recently opened projects and tasks (this browser) -------------------------------------------------------------------
const clean = (entry) => ({
  kind: entry.kind,
  name: String(entry.name),
  label: String(entry.label || entry.name),
  hint: entry.hint ? String(entry.hint) : "",
});
const valid = (entry) => Boolean(entry) && KINDS.has(entry.kind) && typeof entry.name === "string" && entry.name !== "";

const saved = read(RECENT_KEY, []);
export const recent = ref((Array.isArray(saved) ? saved : []).filter(valid).map(clean));

/** A project or task just opened goes to the front of the list (once). */
export function remember(entry) {
  if (!entry || !KINDS.has(entry.kind) || entry.name == null || entry.name === "") return;
  const item = clean(entry);
  recent.value = [item, ...recent.value.filter((row) => !(row.kind === item.kind && row.name === item.name))].slice(0, RECENT_LIMIT);
  write(RECENT_KEY, recent.value);
}

/** Signing out forgets what this browser saw. */
export function forgetRecent() {
  recent.value = [];
  write(RECENT_KEY, null);
}

/** Recent projects that are not pinned already (the sidebar shows both lists). */
export const recentProjects = computed(() => recent.value.filter((row) => row.kind === "project" && !isPinned(row.name)).slice(0, 3));

export const projectPath = (name, tab = "") => `/du-an/${encodeURIComponent(name)}${tab ? `/${tab}` : ""}`;
export const taskPath = (name) => `/cong-viec/${encodeURIComponent(name)}`;
export const pathOf = (entry) => (entry.kind === "task" ? taskPath(entry.name) : projectPath(entry.name));

// --- the sidebar: folded to icons on a computer, groups left open ---------------------------------------------------------
export const folded = ref(read(FOLDED_KEY, false) === true);

export function setFolded(value) {
  folded.value = Boolean(value);
  write(FOLDED_KEY, folded.value ? true : null);
}

const savedOpen = read(OPEN_KEY, null);
export const openGroups = ref(Array.isArray(savedOpen) ? savedOpen.filter((name) => typeof name === "string") : []);

export function setGroupOpen(name, open) {
  const others = openGroups.value.filter((group) => group !== name);
  openGroups.value = open ? [...others, name] : others;
  write(OPEN_KEY, openGroups.value);
}

/** Lower case and without Vietnamese accents, for matching what was typed ("nha xuong" finds "Nhà xưởng"). */
export function fold(text) {
  return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase();
}

// --- the breadcrumb ------------------------------------------------------------------------------------------------------
// The router lives under /pm, so a server route "/pm/danh-muc/x" is "/danh-muc/x" to it.
export const toPath = (route) => String(route || "").replace(/^\/pm/, "") || "/";

/** The sidebar entry a path belongs to: the one whose route is the longest start of the path. */
export function navEntry(path, nav = boot.nav) {
  let best = null;
  for (const group of nav || []) {
    for (const item of group.items || []) {
      const target = toPath(item.route);
      const hit = path === target || (target !== "/" && path.startsWith(`${target}/`));
      if (hit && (!best || target.length > toPath(best.item.route).length)) best = { group: group.group, item };
    }
  }
  return best;
}

/** "Công việc › Dự án › Nhà xưởng" from the sidebar and the page's own title; the last crumb is the page itself. */
export function trail(path, title = "", nav = boot.nav) {
  const entry = navEntry(path, nav);
  const crumbs = [];
  if (entry) {
    crumbs.push({ label: entry.group });
    crumbs.push({ label: entry.item.label, to: toPath(entry.item.route) });
  }
  if (title && (!crumbs.length || crumbs[crumbs.length - 1].label !== title)) crumbs.push({ label: title });
  const out = crumbs.filter((crumb, index) => index === 0 || crumb.label !== crumbs[index - 1].label);
  if (out.length) delete out[out.length - 1].to; // the page you are on is not a link
  return out;
}
