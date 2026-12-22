<script setup>
import { computed, onMounted, ref } from "vue";
import DataTable from "../components/DataTable.vue";
import HealthBadge from "../components/HealthBadge.vue";
import Icon from "../components/Icon.vue";
import PageHeader from "../components/PageHeader.vue";
import ProgressBar from "../components/ProgressBar.vue";
import { api } from "../lib/api.js";
import { formatDate } from "../lib/format.js";
import { slipText, slipTone } from "../lib/gantt.js";
import { HEALTH, healthColour } from "../lib/health.js";
import { columnText, extraColumns, percent, sparkline, toneText } from "../lib/people.js";
import { nextSort, sortRows } from "../lib/table.js";
import { variance } from "../lib/work.js";

// Danh mục dự án: every running project I may read, the worst first: health and why, progress against plan, SPI,
// forecast end, current phase, open alerts; v2 (M9): work finished on time (4 weeks), members overloaded this week, the
// trend of the progress (8 weeks), and the columns of the industry layers (cost against the work done...).
const data = ref({ rows: [], totals: {}, alerts_open: 0 });
const health = ref("");
const loading = ref(false);
const error = ref("");
const extras = computed(() => extraColumns(data.value.rows));
const sort = ref(""); // the server's order (the worst first) until a header is clicked
const COLUMNS = computed(() => [
  { key: "project_name", label: "Dự án", minWidth: "14rem" },
  { key: "pm_health", label: "Sức khỏe", value: (row) => ["Đỏ", "Vàng", "Xanh"].indexOf(row.pm_health) },
  { key: "percent_complete", label: "Tiến độ / kế hoạch", type: "number", align: "left", minWidth: "9rem" },
  { key: "pm_spi", label: "SPI", type: "number" },
  { key: "pm_forecast_end", label: "Dự báo xong", type: "date" },
  { key: "phase", label: "Giai đoạn hiện tại" },
  { key: "alerts_open", label: "Cảnh báo", type: "number" },
  { key: "late", label: "Quá hạn", type: "number" },
  { key: "on_time_rate", label: "Đúng hạn (4 tuần)", type: "number" },
  { key: "overloaded", label: "Người quá tải", type: "number" },
  { key: "trend", label: "Xu hướng", sortable: false },
  ...extras.value.map((col) => ({ key: `x_${col.key}`, label: col.label, align: "right", value: (row) => row.extra?.[col.key]?.value })),
]);
const filtered = computed(() => (health.value ? data.value.rows.filter((r) => r.pm_health === health.value) : data.value.rows));
const rows = computed(() => sortRows(filtered.value, sort.value, COLUMNS.value));
const link = (row, tab = "tong-quan") => `/du-an/${encodeURIComponent(row.name)}/${tab}`;
const rateTone = (rate) => (rate === null || rate === undefined ? "" : rate < 0.7 ? "text-danger" : rate < 0.9 ? "text-warning" : "text-success");

async function load() {
  loading.value = true;
  error.value = "";
  try {
    data.value = await api.alerts.portfolio();
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <PageHeader title="Danh mục dự án" subtitle="Các dự án đang chạy, dự án cần chú ý nhất ở trên.">
    <button class="btn btn-ghost" type="button" :disabled="loading" @click="load"><Icon name="refresh-cw" :size="16" /> Tải lại</button>
  </PageHeader>

  <div class="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4" role="group" aria-label="Lọc theo sức khỏe">
    <button v-for="level in HEALTH" :key="level" type="button" class="card px-4 py-3 text-left"
            :class="{ 'ring-2 ring-primary': health === level }" :aria-pressed="health === level"
            @click="health = health === level ? '' : level">
      <span class="block text-xs text-ink-muted">Sức khỏe {{ level }}</span>
      <span class="text-2xl font-semibold" :class="healthColour(level)">{{ data.totals[level] || 0 }}</span>
      <span class="text-xs text-ink-muted"> dự án</span>
    </button>
    <RouterLink to="/canh-bao" class="card block px-4 py-3 text-ink no-underline">
      <span class="block text-xs text-ink-muted">Cảnh báo đang mở</span>
      <span class="text-2xl font-semibold">{{ data.alerts_open }}</span>
    </RouterLink>
  </div>

  <section class="card overflow-hidden">
    <DataTable :columns="COLUMNS" :rows="rows" :loading="loading" :error="error" :sort="sort" label="Danh mục dự án" storage-key="danh-muc-du-an"
               sticky-first :row-attrs="() => ({ 'data-portfolio-row': '' })" empty-icon="folder-kanban" empty-title="Không có dự án nào"
               :empty-text="health ? 'Không có dự án đang chạy nào ở mức sức khỏe này.' : 'Dự án bạn tham gia hoặc được cấp quyền xem sẽ hiện ở đây.'"
               @sort="sort = nextSort(sort, $event)">
      <template #cell-project_name="{ row }">
        <RouterLink :to="link(row)" class="font-medium">{{ row.project_name }}</RouterLink>
        <span class="block text-xs font-normal text-ink-muted">{{ row.pm_code || row.name }} · {{ row.manager_name || "Chưa có quản lý" }}</span>
      </template>
      <template #cell-pm_health="{ row }"><HealthBadge :level="row.pm_health" :reason="row.pm_health_reason" detailed short /></template>
      <template #cell-percent_complete="{ row }">
        <ProgressBar :value="row.percent_complete" :planned="row.planned_progress" :label="`Tiến độ ${row.project_name}`" />
        <span class="text-xs">{{ Math.round(row.percent_complete || 0) }}% / {{ Math.round(row.planned_progress || 0) }}%
          <strong :class="variance(row.percent_complete, row.planned_progress) < -5 ? 'text-danger' : 'text-success'">({{ variance(row.percent_complete, row.planned_progress) >= 0 ? "+" : "" }}{{ variance(row.percent_complete, row.planned_progress) }})</strong></span>
      </template>
      <template #cell-pm_spi="{ row }"><span :class="row.pm_spi && row.pm_spi < 0.95 ? 'text-danger' : ''">{{ row.pm_spi ? Number(row.pm_spi).toFixed(2) : "—" }}</span></template>
      <template #cell-pm_forecast_end="{ row }">
        {{ formatDate(row.pm_forecast_end) || "—" }}<span class="block text-xs" :class="slipTone(row.forecast_slip)">{{ slipText(row.forecast_slip) }}</span>
      </template>
      <template #cell-phase="{ row }">{{ row.phase || "—" }}<span v-if="row.phase_waiting" class="badge badge-warning ml-1">Chờ duyệt</span></template>
      <template #cell-alerts_open="{ row }">
        <RouterLink v-if="row.alerts_open" :to="link(row)" class="font-semibold text-danger">{{ row.alerts_open }}</RouterLink><span v-else>0</span>
      </template>
      <template #cell-late="{ row }"><span :class="row.late ? 'font-semibold text-danger' : ''">{{ row.late }}</span></template>
      <template #cell-on_time_rate="{ row }"><span class="font-semibold" :class="rateTone(row.on_time_rate)" data-on-time>{{ percent(row.on_time_rate) }}</span></template>
      <template #cell-overloaded="{ row }">
        <span data-overloaded>
          <RouterLink v-if="row.overloaded" :to="`/khoi-luong-cong-viec?project=${encodeURIComponent(row.name)}`" class="font-semibold text-danger">{{ row.overloaded }}</RouterLink><span v-else>0</span>
        </span>
      </template>
      <template #cell-trend="{ row }">
        <svg v-if="(row.trend || []).length > 1" width="64" height="20" viewBox="0 0 64 20" role="img" :aria-label="`Tiến độ 8 tuần: ${(row.trend || []).join(', ')}%`">
          <polyline :points="sparkline(row.trend, 64, 20)" fill="none" stroke="currentColor" stroke-width="1.5" class="text-primary" />
        </svg>
        <span v-else class="text-xs text-ink-muted">—</span>
      </template>
      <template v-for="col in extras" :key="col.key" #[`cell-x_${col.key}`]="{ row }">
        <span :class="toneText(row.extra?.[col.key]?.tone)" :data-extra="col.key">{{ columnText(row.extra?.[col.key]) }}</span>
      </template>
    </DataTable>
  </section>
  <p v-if="data.truncated" class="mt-2 text-xs text-ink-muted">Chỉ hiện 300 dự án đầu.</p>
</template>
