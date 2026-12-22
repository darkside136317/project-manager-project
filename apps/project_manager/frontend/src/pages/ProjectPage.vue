<script setup>
import { computed, nextTick, provide, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import HealthBadge from "../components/HealthBadge.vue";
import Icon from "../components/Icon.vue";
import ProgressBar from "../components/ProgressBar.vue";
import TaskDrawer from "../components/TaskDrawer.vue";
import { api } from "../lib/api.js";
import { formatDate } from "../lib/format.js";
import { isPinned, PIN_LIMIT, projectPath, remember, setPinned } from "../lib/nav.js";
import { pageCrumbs, pageTitle } from "../lib/page.js";
import { toast, toastError } from "../lib/toast.js";
import { groupTabs, PROJECT_TABS } from "../lib/work.js";
import { projectTabs } from "../modules.js";
import BaselineTab from "./project/BaselineTab.vue";
import BudgetTab from "./project/BudgetTab.vue";
import CalendarTab from "./project/CalendarTab.vue";
import ChangesTab from "./project/ChangesTab.vue";
import ControlTab from "./project/ControlTab.vue";
import DiscussionTab from "./project/DiscussionTab.vue";
import DocumentsTab from "./project/DocumentsTab.vue";
import FormsTab from "./project/FormsTab.vue";
import GanttTab from "./project/GanttTab.vue";
import KanbanTab from "./project/KanbanTab.vue";
import MembersTab from "./project/MembersTab.vue";
import OverviewTab from "./project/OverviewTab.vue";
import PeopleTab from "./project/PeopleTab.vue";
import WbsTab from "./project/WbsTab.vue";

// /pm/du-an/:id/:tab — one project. The overview is loaded here (title, permissions) and shared with the tabs; any
// tab opens a task in the drawer through `openTask`, and a change there asks the tab to reload (`version`).
// The tabs sit in groups (D24): on a computer a row of groups over the tabs of the open group, on a phone one list.
const route = useRoute();
const router = useRouter();
const CORE = { "tong-quan": OverviewTab, "cong-viec": WbsTab, gantt: GanttTab, kanban: KanbanTab, lich: CalendarTab, "ai-lam-gi": PeopleTab,
  "bieu-mau": FormsTab, baseline: BaselineTab, "thanh-vien": MembersTab, "trao-doi": DiscussionTab, "tai-lieu": DocumentsTab,
  "ngan-sach": BudgetTab, "rui-ro": ControlTab, "phat-sinh": ChangesTab };
const tabs = projectTabs(PROJECT_TABS);  // with the tabs of the installed industry layers (modules.js)
const TABS = { ...CORE, ...Object.fromEntries(tabs.filter((item) => item.component).map((item) => [item.slug, item.component])) };

const groups = groupTabs(tabs);
const project = computed(() => String(route.params.id || ""));
const tab = computed(() => (TABS[route.params.tab] ? String(route.params.tab) : "tong-quan"));
const current = computed(() => tabs.find((item) => item.slug === tab.value) || tabs[0]);
const currentGroup = computed(() => groups.find((group) => group.tabs.includes(current.value)) || groups[0]);
// the tab last opened in each group, so that a group opens where the person left it (this visit)
const lastTab = reactive({});
watch(current, (item) => { if (item?.group) lastTab[item.group] = item.slug; }, { immediate: true });
const groupTarget = (group) => (group.tabs.find((item) => item.slug === lastTab[group.label]) || group.tabs[0]).slug;
// a group of one tab with its own name needs no second row
const showTabs = computed(() => currentGroup.value.tabs.length > 1 || currentGroup.value.tabs[0].label !== currentGroup.value.label);
const overview = ref(null);
const error = ref("");
const task = ref(String(route.query.viec || ""));
const version = ref(0);

async function load() {
  error.value = "";
  try {
    overview.value = await api.projects.overview(project.value);
    const info = overview.value.project;
    remember({ kind: "project", name: project.value, label: info.project_name, hint: info.pm_code || "" });
  } catch (e) {
    error.value = e.message;
  }
}

// top bar: "Dự án › Nhà xưởng Tân Uyên › Vật tư" (the router clears it on every navigation, tabs included)
watch([overview, current], ([data, item]) => {
  const name = data?.project.project_name || project.value;
  pageTitle.value = name;
  pageCrumbs.value = [{ label: "Dự án", to: "/du-an" }, ...(item.slug === "tong-quan"
    ? [{ label: name }] : [{ label: name, to: projectPath(project.value) }, { label: item.label }])];
}, { immediate: true });

const pinned = computed(() => isPinned(project.value));
const pinning = ref(false);
async function togglePin() {
  pinning.value = true;
  try {
    await setPinned(project.value, !pinned.value);
    toast(pinned.value ? "Đã ghim lên thanh bên" : "Đã bỏ ghim");
  } catch (e) {
    toastError(e.message);
  } finally {
    pinning.value = false;
  }
}

function pick(event) {
  router.push(projectPath(project.value, event.target.value));
}

/** Arrow keys move between the links of one row (groups, or tabs). */
async function onRowKey(event) {
  const keys = { ArrowRight: 1, ArrowLeft: -1, Home: "first", End: "last" };
  if (!(event.key in keys)) return;
  const links = [...event.currentTarget.querySelectorAll("a")];
  const at = links.indexOf(document.activeElement);
  if (at < 0) return;
  event.preventDefault();
  const step = keys[event.key];
  const next = step === "first" ? 0 : step === "last" ? links.length - 1 : (at + step + links.length) % links.length;
  await nextTick();
  links[next].focus();
}

function openTask(name) {
  task.value = name || "";
  router.replace({ query: { ...route.query, viec: name || undefined } });
}

function changed() {
  version.value += 1;
  load();
}

provide("project", { name: project, overview, openTask, version, reload: changed });
watch(project, () => {
  overview.value = null;
  load();
}, { immediate: true });
</script>

<template>
  <p v-if="error" class="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{{ error }}</p>
  <template v-else>
    <header class="card mb-4 flex flex-wrap items-start gap-x-6 gap-y-3 px-4 py-3" data-project-header>
      <div class="min-w-0 flex-1">
        <h1 class="m-0 text-lg font-semibold tracking-tight sm:text-xl">{{ overview?.project.project_name || project }}</h1>
        <p v-if="overview" class="m-0 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
          <span>{{ overview.project.pm_code || overview.project.name }} · {{ overview.project.pm_state }}</span>
          <HealthBadge v-if="overview.project.pm_health" :level="overview.project.pm_health" :reason="overview.project.pm_health_reason" short />
          <span v-if="overview.manager_name" class="inline-flex items-center gap-1"><Icon name="user-check" :size="14" /> {{ overview.manager_name }}</span>
          <span v-if="overview.project.expected_start_date || overview.project.expected_end_date" class="inline-flex items-center gap-1">
            <Icon name="calendar-clock" :size="14" /> {{ formatDate(overview.project.expected_start_date) || "?" }} – {{ formatDate(overview.project.expected_end_date) || "?" }}
          </span>
        </p>
      </div>
      <div v-if="overview" class="flex w-full items-center gap-3 sm:w-auto">
        <div class="min-w-0 flex-1 sm:w-44 sm:flex-none" :title="`Thực tế ${Math.round(overview.project.percent_complete || 0)}% · kế hoạch ${Math.round(overview.planned_progress || 0)}%`">
          <p class="m-0 mb-1 flex justify-between text-xs text-ink-muted"><span>Tiến độ</span><span class="num">{{ Math.round(overview.project.percent_complete || 0) }}%</span></p>
          <ProgressBar :value="Number(overview.project.percent_complete) || 0" :planned="overview.planned_progress ?? null" label="Tiến độ dự án" />
        </div>
        <button class="btn btn-sm shrink-0" type="button" :aria-pressed="pinned" :disabled="pinning"
          :title="pinned ? 'Bỏ ghim khỏi thanh bên' : `Ghim lên thanh bên (tối đa ${PIN_LIMIT} dự án)`" @click="togglePin">
          <Icon :name="pinned ? 'pin-off' : 'pin'" :size="15" /> {{ pinned ? "Bỏ ghim" : "Ghim" }}
        </button>
      </div>
    </header>

    <nav class="project-sections mb-5" aria-label="Các mục của dự án">
      <div class="hidden md:block">
        <div class="flex gap-1 overflow-x-auto" @keydown="onRowKey">
          <RouterLink v-for="group in groups" :key="group.label" :to="projectPath(project, groupTarget(group))"
            class="flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm no-underline"
            :class="group === currentGroup ? 'bg-primary-soft font-semibold text-primary' : 'text-ink-muted hover:bg-surface-muted hover:text-ink'"
            :aria-current="group === currentGroup ? 'true' : undefined" data-tab-group>
            <Icon :name="group.icon" :size="16" /> {{ group.label }}
          </RouterLink>
        </div>
        <div v-if="showTabs" class="mt-1 flex gap-1 overflow-x-auto border-b border-line" @keydown="onRowKey">
          <RouterLink v-for="item in currentGroup.tabs" :key="item.slug" :to="projectPath(project, item.slug)"
            class="-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm no-underline"
            :class="tab === item.slug ? 'border-primary font-semibold text-primary' : 'border-transparent text-ink-muted hover:text-ink'"
            :aria-current="tab === item.slug ? 'page' : undefined">
            <Icon :name="item.icon" :size="16" /> {{ item.label }}
          </RouterLink>
        </div>
        <div v-else class="mt-1 border-b border-line"></div>
      </div>
      <div class="md:hidden">
        <label class="sr-only" for="project-section">Mục</label>
        <select id="project-section" class="input w-full" :value="tab" @change="pick">
          <optgroup v-for="group in groups" :key="group.label" :label="group.label">
            <option v-for="item in group.tabs" :key="item.slug" :value="item.slug">{{ item.label }}</option>
          </optgroup>
        </select>
      </div>
    </nav>
    <component :is="TABS[tab]" v-if="overview" :key="`${project}-${tab}`" />
  </template>
  <TaskDrawer :name="task" @close="openTask('')" @changed="changed" />
</template>

<style scoped>
/* the sections stay in view while a long tab scrolls (under the top bar, h-14) */
.project-sections { position: sticky; top: 3.5rem; z-index: 10; margin-left: -0.25rem; margin-right: -0.25rem;
  padding: 0.25rem 0.25rem 0; background: var(--pm-background); }
</style>
