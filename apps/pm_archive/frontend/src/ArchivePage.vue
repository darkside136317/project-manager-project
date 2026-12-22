<script setup>
import { onMounted, ref } from "vue";
import DataTable from "@pm/components/DataTable.vue";
import ListToolbar from "@pm/components/ListToolbar.vue";
import PageHeader from "@pm/components/PageHeader.vue";
import { toast, toastError } from "@pm/lib/toast.js";
import { archive, dayText, periodText, retentionText, stateClass, STATES } from "./archive.js";

// /pm/luu-tru — every archive file the user may read, across projects: filters (state, year, text), the files waiting for
// the archivist, the last integrity check; "Kiểm tra toàn vẹn" for the archivist.
const FILTERS = [
  { fieldname: "status", label: "Trạng thái", fieldtype: "Select", options: STATES },
  { fieldname: "year", label: "Năm kết thúc", fieldtype: "Int" },
];
const COLUMNS = [
  { key: "file_number", label: "Số hồ sơ" },
  { key: "title", label: "Tiêu đề", minWidth: "14rem" },
  { key: "project_name", label: "Dự án" },
  { key: "period", label: "Thời gian", value: (file) => periodText(file.start_date, file.end_date) },
  { key: "item_count", label: "Tài liệu", type: "number" },
  { key: "retention", label: "Bảo quản" },
  { key: "status", label: "Trạng thái", type: "status", tone: "archive" },
];
const search = ref("");
const filters = ref({ status: "", year: "" });
const rows = ref([]);
const next = ref(null);
const info = ref(null);
const loading = ref(false);
const error = ref("");

async function load(more = false) {
  loading.value = true;
  try {
    const result = await archive.listing({ ...filters.value, search: search.value }, more ? next.value : null);
    rows.value = more ? [...rows.value, ...result.rows] : result.rows;
    next.value = result.next;
    info.value = result;
    error.value = "";
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

function waitingOnly() {
  filters.value = { ...filters.value, status: "Chờ nộp lưu" };
  load();
}

function onSearch(value) {
  search.value = value;
  load();
}

async function check() {
  try {
    await archive.startCheck();
    toast("Đã xếp lần kiểm tra toàn vẹn: kết quả có ở đây khi xong");
  } catch (e) {
    toastError(e.message);
  }
}

onMounted(() => load());
</script>

<template>
  <PageHeader title="Lưu trữ hồ sơ" subtitle="Hồ sơ lưu trữ của các dự án: đang lập, chờ nộp lưu, đã nộp lưu.">
    <RouterLink class="btn" :to="{ path: '/bao-cao/muc-luc-ho-so' }">Mục lục hồ sơ</RouterLink>
    <button v-if="info?.can.file" class="btn" type="button" data-check @click="check">Kiểm tra toàn vẹn</button>
  </PageHeader>

  <div v-if="info" class="mb-4 flex flex-wrap gap-3 text-sm">
    <button v-if="info.waiting" class="card px-4 py-2 text-left" type="button" data-waiting @click="waitingOnly">
      <span class="block text-xs text-ink-muted">Chờ nộp lưu</span><span class="text-lg font-semibold text-warning">{{ info.waiting }}</span>
    </button>
    <div v-if="info.last_check" class="card px-4 py-2" data-last-check>
      <span class="block text-xs text-ink-muted">Kiểm tra toàn vẹn gần nhất ({{ dayText(info.last_check.run_on) }})</span>
      <span :class="stateClass(info.last_check.status)">{{ info.last_check.status }}</span>
      <span class="ml-2">{{ info.last_check.checked }} tài liệu<template v-if="info.last_check.changed || info.last_check.missing">,
        {{ info.last_check.changed }} bị đổi, {{ info.last_check.missing }} bị mất</template></span>
    </div>
  </div>

  <ListToolbar :search="search" v-model="filters" :filters="FILTERS" views="luu-tru" placeholder="Tìm tiêu đề, số hồ sơ, trích yếu"
               search-label="Tìm hồ sơ" reload :loading="loading" @update:search="onSearch" @apply="load()" @reload="load()" />

  <p v-if="error" class="mb-3 rounded-md bg-surface-muted px-3 py-2 text-sm text-ink-muted" role="status">{{ error }}</p>
  <section class="card overflow-hidden">
    <DataTable :columns="COLUMNS" :rows="rows" :loading="loading" label="Hồ sơ lưu trữ" storage-key="luu-tru" sticky-first
               :row-label="(file) => file.file_number" :row-attrs="() => ({ 'data-register-row': '' })" empty-icon="archive"
               empty-title="Không có hồ sơ" empty-text="Hồ sơ lưu trữ hình thành từ các dự án, ở tab Hồ sơ lưu trữ của từng dự án.">
      <template #cell-file_number="{ row }">
        <RouterLink class="whitespace-nowrap" :to="`/luu-tru/${encodeURIComponent(row.name)}`">{{ row.file_number }}</RouterLink>
      </template>
      <template #cell-project_name="{ row }">
        <RouterLink :to="`/du-an/${encodeURIComponent(row.project)}/ho-so-luu-tru`">{{ row.project_name }}</RouterLink>
      </template>
      <template #cell-retention="{ row }">
        {{ retentionText(row.retention) }}<span v-if="row.expires_on" class="block text-xs text-ink-muted">đến {{ dayText(row.expires_on) }}</span>
      </template>
    </DataTable>
  </section>
  <div v-if="next" class="mt-3 text-center"><button class="btn" type="button" :disabled="loading" @click="load(true)">Xem thêm</button></div>
</template>
