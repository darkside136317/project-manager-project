<script setup>
import { onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import DataTable from "../components/DataTable.vue";
import Drawer from "../components/Drawer.vue";
import HealthBadge from "../components/HealthBadge.vue";
import Icon from "../components/Icon.vue";
import ListToolbar from "../components/ListToolbar.vue";
import PageHeader from "../components/PageHeader.vue";
import ProgressBar from "../components/ProgressBar.vue";
import { api } from "../lib/api.js";
import { formatDate } from "../lib/format.js";
import { projectPath } from "../lib/nav.js";
import { toast } from "../lib/toast.js";
import { variance } from "../lib/work.js";

// Dự án: every project the user may see, with progress against plan; new projects, empty or from a template.
const STATES = ["Chuẩn bị", "Đang thực hiện", "Tạm dừng", "Đóng", "Hủy"];
const METHODS = ["Theo thời lượng", "Theo trọng số", "Bằng nhau"];
const EMPTY = { project_name: "", pm_code: "", expected_start_date: "", expected_end_date: "", pm_rollup_method: "", template: "" };
const FILTERS = [
  { fieldname: "state", label: "Tình trạng", fieldtype: "Select", options: STATES },
  { fieldname: "templates", label: "Dự án mẫu", fieldtype: "Check" },
];
const COLUMNS = [
  { key: "project_name", label: "Dự án", minWidth: "15rem" },
  { key: "pm_code", label: "Mã", hidden: true },
  { key: "manager_name", label: "Quản lý", type: "user", sortable: false },
  { key: "pm_state", label: "Tình trạng", type: "status", tone: "project", value: (row) => (row.pm_is_template ? "Mẫu" : row.pm_state) },
  { key: "pm_health", label: "Sức khỏe" },
  { key: "percent_complete", label: "Tiến độ", type: "progress" },
  { key: "tasks", label: "Việc", sortable: false, align: "right" },
  { key: "expected_start_date", label: "Bắt đầu", type: "date", hidden: true },
  { key: "expected_end_date", label: "Kết thúc", type: "date" },
  { key: "pm_forecast_end", label: "Dự báo xong", type: "date", hidden: true },
];
const route = useRoute();
const router = useRouter();
const search = ref("");
const filters = ref({ state: "", templates: 0 });
const sort = ref("modified desc");
const rows = ref([]);
const more = ref(false);
const canCreate = ref(false);
const loading = ref(false);
const error = ref("");
const creating = ref(false);
const templates = ref([]);
const form = reactive({ ...EMPTY });
const saving = ref(false);

let ticket = 0; // only the newest answer is shown when the filters change quickly
async function load(append = false) {
  const mine = ++ticket;
  loading.value = true;
  error.value = "";
  try {
    const result = await api.projects.list({ search: search.value, state: filters.value.state, templates: filters.value.templates ? 1 : 0,
      sort: sort.value, start: append ? rows.value.length : 0 });
    if (mine !== ticket) return;
    rows.value = append ? [...rows.value, ...result.rows] : result.rows;
    more.value = result.more;
    canCreate.value = result.can_create;
  } catch (e) {
    if (mine === ticket) error.value = e.message;
  } finally {
    if (mine === ticket) loading.value = false;
  }
}

async function openCreate() {
  Object.assign(form, EMPTY);
  creating.value = true;
  templates.value = (await api.projects.list({ templates: 1, limit: 200 })).rows;
}

async function create() {
  saving.value = true;
  try {
    const { template, ...values } = form;
    for (const key of Object.keys(values)) if (!values[key]) delete values[key];
    const result = await api.projects.create(values, template || null);
    toast(result.tasks ? `Đã tạo dự án với ${result.tasks} công việc từ mẫu` : "Đã tạo dự án");
    creating.value = false;
    router.push(`/du-an/${encodeURIComponent(result.name)}/tong-quan`);
  } catch (e) {
    toast(e.message, "error", 7000);
  } finally {
    saving.value = false;
  }
}

function onSort(key) {
  sort.value = sort.value === `${key} asc` ? `${key} desc` : `${key} asc`;
  load();
}
const late = (row) => row.expected_end_date && row.pm_forecast_end && row.pm_forecast_end > row.expected_end_date;
const open = (row) => router.push(projectPath(row.name));
function onSearch(value) {
  search.value = value;
  load();
}
// "Tạo dự án" of the home page opens the form here (?tao=1)
onMounted(async () => {
  await load();
  if (route.query.tao && canCreate.value) {
    router.replace({ query: { ...route.query, tao: undefined } });
    openCreate();
  }
});
</script>

<template>
  <PageHeader title="Dự án" subtitle="Tiến độ thực tế so với kế hoạch của từng dự án.">
    <button v-if="canCreate" class="btn btn-primary" type="button" @click="openCreate"><Icon name="plus" :size="16" /> Tạo dự án</button>
  </PageHeader>

  <ListToolbar :search="search" v-model="filters" :filters="FILTERS" views="du-an" placeholder="Tìm theo tên hoặc mã"
               search-label="Tìm dự án" reload :loading="loading" @update:search="onSearch" @apply="load()" @reload="load()" />

  <section class="card overflow-hidden">
    <DataTable :columns="COLUMNS" :rows="rows" :loading="loading" :error="error" :sort="sort" label="Danh sách dự án" storage-key="du-an"
               clickable sticky-first :row-attrs="(row) => ({ 'data-project-row': row.name })" empty-icon="folder-kanban"
               :empty-title="search || filters.state ? 'Không có dự án khớp bộ lọc' : 'Chưa có dự án nào'"
               empty-text="Dự án bạn tham gia hoặc được cấp quyền xem sẽ hiện ở đây." @sort="onSort" @open="open">
      <template #cell-project_name="{ row }">
        <RouterLink :to="projectPath(row.name)" class="font-semibold text-ink no-underline hover:underline">{{ row.project_name }}</RouterLink>
        <span class="block text-xs font-normal text-ink-muted">{{ row.pm_code || row.name }}</span>
      </template>
      <template #cell-pm_code="{ row }"><span class="whitespace-nowrap text-ink-muted">{{ row.pm_code || row.name }}</span></template>
      <template #cell-pm_health="{ row }">
        <HealthBadge v-if="row.pm_health && !row.pm_is_template" :level="row.pm_health" :reason="row.pm_health_reason" short />
      </template>
      <template #cell-percent_complete="{ row }">
        <span class="inline-flex min-w-[11rem] items-center gap-2">
          <ProgressBar class="w-20" :value="row.percent_complete" :planned="row.planned_progress" />
          <span class="w-10 text-right font-semibold text-ink">{{ Math.round(row.percent_complete || 0) }}%</span>
          <span class="text-xs" :class="variance(row.percent_complete, row.planned_progress) < -5 ? 'text-danger' : 'text-success'"
                :title="`Kế hoạch ${Math.round(row.planned_progress)}%`">
            {{ variance(row.percent_complete, row.planned_progress) >= 0 ? "+" : "" }}{{ variance(row.percent_complete, row.planned_progress) }}
          </span>
        </span>
      </template>
      <template #cell-tasks="{ row }">
        <span class="whitespace-nowrap">{{ row.done }}/{{ row.tasks }}</span>
        <span v-if="row.late" class="ml-1 whitespace-nowrap text-xs font-medium text-danger">· {{ row.late }} trễ</span>
      </template>
      <template #cell-pm_forecast_end="{ row, value }">
        <span :class="late(row) ? 'font-medium text-danger' : ''">{{ formatDate(value) }}</span>
      </template>
    </DataTable>
  </section>
  <div v-if="more" class="mt-3 text-center"><button class="btn" type="button" :disabled="loading" @click="load(true)">Xem thêm</button></div>

  <Drawer :open="creating" title="Tạo dự án" @close="creating = false">
    <form id="create-project" class="space-y-4" @submit.prevent="create">
      <div><label class="label" for="p-name">Tên dự án *</label><input id="p-name" v-model="form.project_name" class="input" required /></div>
      <div><label class="label" for="p-code">Mã dự án</label><input id="p-code" v-model="form.pm_code" class="input" /></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="label" for="p-start">Bắt đầu</label><input id="p-start" v-model="form.expected_start_date" class="input" type="date" /></div>
        <div><label class="label" for="p-end">Kết thúc</label><input id="p-end" v-model="form.expected_end_date" class="input" type="date" /></div>
      </div>
      <div>
        <label class="label" for="p-template">Từ dự án mẫu</label>
        <select id="p-template" v-model="form.template" class="input">
          <option value="">Không dùng mẫu (dự án trống)</option>
          <option v-for="item in templates" :key="item.name" :value="item.name">{{ item.project_name }} ({{ item.tasks }} việc)</option>
        </select>
        <p class="mt-1 text-xs text-ink-muted">Cây công việc của mẫu được chép sang, ngày dời theo ngày bắt đầu của dự án mới.</p>
      </div>
      <div>
        <label class="label" for="p-method">Cách tính tiến độ</label>
        <select id="p-method" v-model="form.pm_rollup_method" class="input">
          <option value="">Mặc định</option>
          <option v-for="method in METHODS" :key="method" :value="method">{{ method }}</option>
        </select>
      </div>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="creating = false">Hủy</button>
      <button class="btn btn-primary" type="submit" form="create-project" :disabled="saving"><Icon v-if="saving" name="loader" spin /> Tạo</button>
    </template>
  </Drawer>
</template>
