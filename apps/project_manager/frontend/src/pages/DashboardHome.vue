<script setup>
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import ActivityRuns from "../components/ActivityRuns.vue";
import EmptyState from "../components/EmptyState.vue";
import HealthBadge from "../components/HealthBadge.vue";
import Icon from "../components/Icon.vue";
import LoadingState from "../components/LoadingState.vue";
import PageHeader from "../components/PageHeader.vue";
import ProgressBar from "../components/ProgressBar.vue";
import { api } from "../lib/api.js";
import { boot } from "../lib/boot.js";
import { formatDate, formatDateTime } from "../lib/format.js";
import { HEALTH, healthColour, spaPath } from "../lib/health.js";
import { ALERTS_ROUTE, APPROVALS_ROUTE, setBadge } from "../lib/nav.js";

// Home (M13 U5): what waits for the user, their work of the coming week, their projects and what happened, from
// api/home.py. Leaders (every project) see the projects by health; the archivist sees the files waiting for filing.
const WEEKDAYS = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];
const router = useRouter();
const data = ref(null);
const loading = ref(true);
const error = ref("");

async function load() {
  loading.value = true;
  error.value = "";
  try {
    data.value = await api.home();
    setBadge(APPROVALS_ROUTE, data.value.approvals.total);
    setBadge(ALERTS_ROUTE, data.value.alerts_open);
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const name = computed(() => boot.user.full_name || boot.user.name);
const today = computed(() => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(data.value?.today || "");
  if (!match) return "";
  const day = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return `${WEEKDAYS[day.getDay()]}, ${formatDate(data.value.today)}`;
});
const leader = computed(() => Boolean(data.value && (data.value.all_projects || data.value.can_view_all)));
const tasks = computed(() => data.value?.tasks || { late: 0, today: 0, week: 0, rows: [] });
const kpis = computed(() => {
  const d = data.value;
  return [
    { key: "late", label: "Việc quá hạn", value: d?.tasks.late, to: "/viec-cua-toi", icon: "alarm-clock", tone: "danger",
      note: "của bạn và tổ của bạn" },
    { key: "week", label: "Đến hạn tuần này", value: d?.tasks.week, to: "/viec-cua-toi", icon: "calendar-clock", tone: "warning",
      note: d?.tasks.today ? `${d.tasks.today} việc hôm nay` : "trong 7 ngày tới" },
    { key: "approvals", label: "Chờ tôi duyệt", value: d?.approvals.total, to: "/cho-duyet", icon: "inbox", tone: "primary",
      note: d?.approvals.groups.length ? `${d.approvals.groups.length} loại` : "không có gì chờ" },
    { key: "alerts", label: "Cảnh báo", value: d?.alerts_open, to: "/canh-bao", icon: "bell", tone: "danger",
      note: "đang mở, gửi cho bạn" },
  ];
});
const TONES = { danger: "text-danger", warning: "text-warning", primary: "text-primary" };
const kpiColour = (kpi) => (Number(kpi.value) > 0 ? TONES[kpi.tone] : "text-ink");
const BUCKETS = { late: "badge badge-danger", today: "badge badge-warning", week: "badge badge-muted" };
const bucketText = (row) => (row.bucket === "late" ? (row.pm_delay_days ? `Trễ ${row.pm_delay_days} ngày` : "Quá hạn")
  : row.bucket === "today" ? "Hôm nay" : formatDate(row.exp_end_date));
const totals = computed(() => data.value?.projects.totals || {});
const openTask = (task) => router.push(`/cong-viec/${encodeURIComponent(task)}`);
const projectLink = (row) => `/du-an/${encodeURIComponent(row.name)}/tong-quan`;
</script>

<template>
  <PageHeader title="Tổng quan" :subtitle="`Xin chào ${name}.${today ? ` Hôm nay ${today}.` : ''}`">
    <RouterLink v-for="action in data?.actions || []" :key="action.route" :to="spaPath(action.route)" class="btn btn-sm"
                data-quick-action><Icon :name="action.icon" :size="14" /> {{ action.label }}</RouterLink>
  </PageHeader>

  <div v-if="error" class="card mb-4 flex flex-wrap items-center gap-3 p-4 text-sm" role="alert">
    <span class="text-danger">{{ error }}</span>
    <button class="btn btn-sm" type="button" @click="load"><Icon name="refresh-cw" :size="14" /> Thử lại</button>
  </div>

  <section aria-label="Số liệu chính" class="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
    <RouterLink v-for="kpi in kpis" :key="kpi.key" :to="kpi.to" class="kpi block text-ink no-underline hover:shadow-pop"
                :data-kpi="kpi.key">
      <p class="kpi-label flex items-center gap-1.5"><Icon :name="kpi.icon" :size="14" /> {{ kpi.label }}</p>
      <p class="kpi-value" :class="kpiColour(kpi)">{{ loading && !data ? "—" : kpi.value ?? 0 }}</p>
      <p class="kpi-note">{{ loading && !data ? "Đang tải…" : kpi.note }}</p>
    </RouterLink>
  </section>

  <section v-if="leader" class="card mb-4 p-4" aria-labelledby="home-health" data-home-health>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="home-health" class="section-title">Sức khỏe các dự án đang chạy</h2>
      <RouterLink to="/danh-muc-du-an" class="text-sm">Danh mục dự án</RouterLink>
    </div>
    <ul class="m-0 mt-3 grid list-none grid-cols-3 gap-3 p-0">
      <li v-for="level in HEALTH" :key="level" class="rounded-lg border border-line px-3 py-2">
        <span class="block text-xs text-ink-muted">{{ level }}</span>
        <span class="block text-xl font-semibold tabular-nums" :class="healthColour(level)">{{ totals[level] || 0 }}</span>
      </li>
    </ul>
  </section>

  <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
    <section class="card p-4" aria-labelledby="home-approvals" data-home-approvals>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 id="home-approvals" class="section-title">Chờ tôi duyệt</h2>
        <RouterLink v-if="data?.approvals.total" to="/cho-duyet" class="text-sm">Xem tất cả ({{ data.approvals.total }})</RouterLink>
      </div>
      <LoadingState v-if="loading && !data" class="mt-3" :rows="3" />
      <EmptyState v-else-if="!data?.approvals.top.length" compact icon="circle-check" title="Không có gì chờ bạn duyệt" />
      <ul v-else class="m-0 mt-3 list-none divide-y divide-line p-0">
        <li v-for="item in data.approvals.top" :key="`${item.type}:${item.name || item.route}`" class="flex items-start gap-3 py-2"
            :data-approval="item.type">
          <Icon :name="item.icon" :size="16" class="mt-0.5 shrink-0 text-ink-muted" />
          <span class="min-w-0 flex-1 text-sm">
            <RouterLink :to="spaPath(item.route)" class="font-medium">{{ item.title }}</RouterLink>
            <span class="block text-xs text-ink-muted">{{ item.label }} · {{ item.project_title }} · {{ formatDateTime(item.since) }}</span>
          </span>
        </li>
      </ul>
    </section>

    <section class="card p-4" aria-labelledby="home-week" data-home-week>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 id="home-week" class="section-title">Việc của tôi 7 ngày tới</h2>
        <RouterLink to="/viec-cua-toi" class="text-sm">Việc của tôi</RouterLink>
      </div>
      <LoadingState v-if="loading && !data" class="mt-3" :rows="3" />
      <EmptyState v-else-if="!tasks.rows.length" compact icon="clipboard-check" title="Không có việc quá hạn hay đến hạn trong 7 ngày tới" />
      <ul v-else class="m-0 mt-3 list-none divide-y divide-line p-0">
        <li v-for="row in tasks.rows" :key="row.name" class="flex items-start gap-3 py-2" :data-week-task="row.bucket">
          <span class="min-w-0 flex-1 text-sm">
            <RouterLink :to="`/cong-viec/${encodeURIComponent(row.name)}`" class="font-medium">
              {{ [row.pm_wbs_code, row.subject].filter(Boolean).join(" ") }}</RouterLink>
            <span class="block text-xs text-ink-muted">{{ row.project_name }} · {{ row.status_label }} · {{ Math.round(row.progress || 0) }}%</span>
          </span>
          <span :class="BUCKETS[row.bucket]" class="shrink-0">{{ bucketText(row) }}</span>
        </li>
      </ul>
      <p v-if="tasks.more" class="m-0 mt-2 text-xs text-ink-muted">Còn việc khác, xem trong Việc của tôi.</p>
    </section>

    <section class="card p-4" aria-labelledby="home-projects" data-home-projects>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 id="home-projects" class="section-title">Dự án của tôi</h2>
        <RouterLink :to="leader ? '/danh-muc-du-an' : '/du-an'" class="text-sm">
          {{ data?.projects.count > data?.projects.rows.length ? `Tất cả ${data.projects.count} dự án` : "Danh sách dự án" }}</RouterLink>
      </div>
      <LoadingState v-if="loading && !data" class="mt-3" :rows="3" />
      <EmptyState v-else-if="!data?.projects.rows.length" compact icon="folder-kanban" title="Chưa có dự án nào đang chạy" />
      <ul v-else class="m-0 mt-3 list-none divide-y divide-line p-0">
        <li v-for="row in data.projects.rows" :key="row.name" class="py-2.5" data-home-project>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <RouterLink :to="projectLink(row)" class="min-w-0 truncate text-sm font-medium">{{ row.project_name }}</RouterLink>
            <HealthBadge :level="row.pm_health" :reason="row.pm_health_reason" />
          </div>
          <ProgressBar class="mt-1.5" :value="row.percent_complete" :planned="row.planned_progress" />
          <p class="m-0 mt-1 text-xs text-ink-muted">
            {{ Math.round(row.percent_complete || 0) }}% · kế hoạch {{ Math.round(row.planned_progress || 0) }}%<template
              v-if="row.late"> · {{ row.late }} việc trễ</template><template v-if="row.alerts_open"> · {{ row.alerts_open }} cảnh báo</template>
          </p>
        </li>
      </ul>
    </section>

    <section v-if="data?.approvals.archive" class="card p-4" aria-labelledby="home-archive" data-home-archive>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 id="home-archive" class="section-title">Hàng chờ lưu trữ</h2>
        <RouterLink to="/luu-tru" class="text-sm">Lưu trữ hồ sơ</RouterLink>
      </div>
      <p class="m-0 mt-1 text-sm text-ink-muted">{{ data.approvals.archive.count }} hồ sơ chờ nộp lưu.</p>
      <ul class="m-0 mt-2 list-none divide-y divide-line p-0">
        <li v-for="item in data.approvals.archive.items.slice(0, 5)" :key="item.name" class="py-2 text-sm">
          <RouterLink :to="spaPath(item.route)" class="font-medium">{{ item.title }}</RouterLink>
          <span class="block text-xs text-ink-muted">{{ item.project_title }} · {{ item.note }}</span>
        </li>
      </ul>
    </section>

    <section class="card p-4 lg:col-span-2" aria-labelledby="home-activity" data-home-activity>
      <h2 id="home-activity" class="section-title">Hoạt động gần đây</h2>
      <LoadingState v-if="loading && !data" class="mt-3" :rows="3" />
      <EmptyState v-else-if="!data?.activity.length" compact icon="activity" title="Chưa có hoạt động nào" />
      <ActivityRuns v-else class="mt-3" :entries="data.activity" :step="8" show-project @task="openTask" />
    </section>
  </div>
</template>
