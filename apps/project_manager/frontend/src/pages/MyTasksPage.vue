<script setup>
import { onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import DataTable from "../components/DataTable.vue";
import Icon from "../components/Icon.vue";
import PageHeader from "../components/PageHeader.vue";
import TaskDrawer from "../components/TaskDrawer.vue";
import { api } from "../lib/api.js";
import { formatDate } from "../lib/format.js";
import { deadlineText, deadlineTone, statusLabel } from "../lib/work.js";

// Việc của tôi: what was given to me (or my crew). Work waiting for my answer first, then late work, then by deadline.
const COLUMNS = [
  { key: "subject", label: "Công việc", minWidth: "18rem" },
  { key: "state", label: "Nhận việc", type: "status", tone: "assignment" },
  { key: "raci", label: "Vai trò" },
  { key: "exp_end_date", label: "Hạn", type: "date" },
  { key: "progress", label: "Tiến độ", type: "progress" },
  { key: "status", label: "Trạng thái", type: "status", tone: "task", format: (value) => statusLabel(value) },
];
const route = useRoute();
const router = useRouter();
const done = ref(false);
const rows = ref([]);
const counts = ref({});
const more = ref(false);
const loading = ref(false);
const error = ref("");
const open = ref(String(route.query.viec || ""));
const waiting = ref({ rows: [], total: 0 });

async function load(append = false) {
  loading.value = true;
  error.value = "";
  try {
    const result = await api.tasks.mine({ done: done.value ? 1 : 0, start: append ? rows.value.length : 0 });
    rows.value = append ? [...rows.value, ...result.rows] : result.rows;
    counts.value = result.counts;
    more.value = result.more;
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

async function loadWaiting() {
  try {
    waiting.value = await api.forms.waiting();
  } catch {
    waiting.value = { rows: [], total: 0 };  // the list of work above matters more
  }
}

function show(name) {
  open.value = name;
  router.replace({ query: { ...route.query, viec: name || undefined } });
}

watch(done, () => load());
onMounted(() => {
  load();
  loadWaiting();
});
</script>

<template>
  <PageHeader title="Việc của tôi" subtitle="Việc được giao cho bạn hoặc đội của bạn.">
    <div class="flex rounded-lg border border-line p-0.5" role="tablist">
      <button class="btn btn-ghost !min-h-0 !py-1" :class="{ 'bg-surface-muted': !done }" type="button" role="tab" :aria-selected="!done" @click="done = false">Đang làm</button>
      <button class="btn btn-ghost !min-h-0 !py-1" :class="{ 'bg-surface-muted': done }" type="button" role="tab" :aria-selected="done" @click="done = true">Đã xong</button>
    </div>
  </PageHeader>

  <div v-if="!done" class="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
    <div class="card px-4 py-3"><p class="m-0 text-xs text-ink-muted">Đang giao</p><p class="m-0 text-xl font-semibold">{{ counts.total || 0 }}</p></div>
    <div class="card px-4 py-3"><p class="m-0 text-xs text-ink-muted">Chờ bạn nhận</p><p class="m-0 text-xl font-semibold text-warning">{{ counts.pending || 0 }}</p></div>
    <div class="card px-4 py-3"><p class="m-0 text-xs text-ink-muted">Quá hạn</p><p class="m-0 text-xl font-semibold text-danger">{{ counts.late || 0 }}</p></div>
    <div class="card px-4 py-3"><p class="m-0 text-xs text-ink-muted">Sắp đến hạn (2 ngày)</p><p class="m-0 text-xl font-semibold">{{ counts.soon || 0 }}</p></div>
  </div>

  <section v-if="waiting.total && !done" class="mb-4" aria-labelledby="forms-waiting">
    <h2 id="forms-waiting" class="m-0 mb-2 text-sm font-semibold">Biểu mẫu chờ bạn duyệt ({{ waiting.total }})</h2>
    <ul class="m-0 list-none space-y-2 p-0">
      <li v-for="form in waiting.rows" :key="form.name">
        <RouterLink :to="`/bieu-mau/${form.name}`" class="card flex flex-wrap items-center gap-2 border-warning px-4 py-2 text-sm text-ink no-underline hover:shadow-pop">
          <span class="font-medium">{{ form.title }}</span>
          <span class="text-xs text-ink-muted">{{ form.task_label || "Cả dự án" }} · {{ form.who }}</span>
          <span class="ml-auto text-xs text-ink-muted">{{ formatDate(form.submitted_on) }}</span>
        </RouterLink>
      </li>
    </ul>
  </section>

  <section class="card overflow-hidden">
    <DataTable :columns="COLUMNS" :rows="rows" row-key="assignment" :loading="loading" :error="error" label="Việc của tôi"
               storage-key="viec-cua-toi" clickable :row-label="(row) => row.subject" :row-attrs="(row) => ({ 'data-my-task': row.name })"
               empty-icon="clipboard-check" :empty-title="done ? 'Chưa có việc nào xong' : 'Bạn chưa được giao việc nào'" @open="show($event.name)">
      <template #cell-subject="{ row }">
        <span class="block"><span class="text-ink-muted">{{ row.pm_wbs_code }}</span> {{ row.subject }}</span>
        <span class="block text-xs font-normal text-ink-muted">{{ row.project_name }}</span>
      </template>
      <template #cell-raci="{ row }">
        <span class="whitespace-nowrap">{{ row.raci }}</span><span v-if="row.team" class="block text-xs text-ink-muted">đội {{ row.team }}</span>
      </template>
      <template #cell-exp_end_date="{ row }">
        <span class="whitespace-nowrap" :class="deadlineTone(deadlineText(row))">{{ deadlineText(row) || formatDate(row.exp_end_date) }}</span>
      </template>
    </DataTable>
  </section>
  <div v-if="more" class="mt-3 text-center">
    <button class="btn" type="button" :disabled="loading" @click="load(true)"><Icon v-if="loading" name="loader" spin /> Xem thêm</button>
  </div>

  <TaskDrawer :name="open" @close="show('')" @changed="load()" />
</template>
