<script setup>
import { computed, onMounted, ref } from "vue";
import DataTable from "../components/DataTable.vue";
import Drawer from "../components/Drawer.vue";
import Icon from "../components/Icon.vue";
import ListToolbar from "../components/ListToolbar.vue";
import PageHeader from "../components/PageHeader.vue";
import PaginationBar from "../components/PaginationBar.vue";
import { api } from "../lib/api.js";
import { cleanLogFilters, latestPurgeDate, logDownloadUrl, prettyJson, purgeConfirmed } from "../lib/admin.js";
import { formatDate, formatDateTime, formatNumber } from "../lib/format.js";
import { toast } from "../lib/toast.js";
import { doctypeLabels } from "../lib/labels.js";
import { vScrollRegion } from "../lib/scrollRegion.js";

// The system log: search and filter, read an entry, download the result, and the guarded clean-up of old entries.
const options = ref({ activity_types: [], users: [], doctypes: [] });
const BLANK = { activity_type: "", user: "", reference_doctype: "", reference_name: "", date_from: "", date_to: "" };
const search = ref("");
const filters = ref({ ...BLANK });
const labelOf = (doctype) => doctypeLabels[doctype] || doctype;
// the panel shows a kind of data by its Vietnamese name; the server is asked with the DocType
const FILTERS = computed(() => [
  { fieldname: "activity_type", label: "Loại thao tác", fieldtype: "Select", options: options.value.activity_types },
  { fieldname: "user", label: "Người dùng", fieldtype: "Select", options: options.value.users },
  { fieldname: "reference_doctype", label: "Loại dữ liệu", fieldtype: "Select", options: options.value.doctypes.map(labelOf) },
  { fieldname: "reference_name", label: "Mã đối tượng", fieldtype: "Data" },
  { fieldname: "date_from", label: "Từ ngày", fieldtype: "Date" },
  { fieldname: "date_to", label: "Đến ngày", fieldtype: "Date" },
]);
const query = computed(() => ({
  ...filters.value, search: search.value,
  reference_doctype: options.value.doctypes.find((d) => labelOf(d) === filters.value.reference_doctype) || filters.value.reference_doctype,
}));
const COLUMNS = [
  { key: "timestamp", label: "Thời gian", type: "datetime" },
  { key: "activity_type", label: "Thao tác" },
  { key: "user", label: "Người dùng" },
  { key: "reference_doctype", label: "Đối tượng" },
  { key: "description", label: "Nội dung", minWidth: "16rem" },
];
const list = ref({ data: [], total: 0, page: 1, page_size: 50 });
const loading = ref(false);
const error = ref("");
const entry = ref(null);

const cleaning = ref(false);
const purge = ref({ before: "", types: [], preview: null, typed: "", busy: false, error: "" });
const maxDate = latestPurgeDate();
const canPurge = computed(() => purgeConfirmed(purge.value.typed, purge.value.preview?.total || 0) && !purge.value.busy);

let ticket = 0;
async function load(page = 1) {
  const mine = ++ticket; // an answer to a filter the user has since changed must not replace the list
  loading.value = true;
  try {
    const answer = await api.logs.list({ ...cleanLogFilters(query.value), page });
    if (mine !== ticket) return;
    list.value = answer;
    error.value = "";
  } catch (e) {
    if (mine === ticket) error.value = e.message;
  } finally {
    if (mine === ticket) loading.value = false;
  }
}
function onSearch(value) {
  search.value = value;
  load(1);
}
onMounted(async () => {
  api.logs.options().then((o) => { options.value = o; }).catch(() => {});
  load(1);
});

async function openEntry(row) {
  try {
    entry.value = await api.logs.get(row.name);
  } catch (e) {
    error.value = e.message;
  }
}


function openClean() {
  purge.value = { before: maxDate, types: [], preview: null, typed: "", busy: false, error: "" };
  cleaning.value = true;
}
async function preview() {
  purge.value.error = "";
  purge.value.preview = null;
  purge.value.typed = "";
  try {
    purge.value.preview = await api.logs.previewPurge(purge.value.before, purge.value.types.length ? purge.value.types : null);
  } catch (e) {
    purge.value.error = e.message;
  }
}
async function runPurge() {
  purge.value.busy = true;
  purge.value.error = "";
  try {
    const result = await api.logs.purge(purge.value.before, purge.value.preview.total, purge.value.types.length ? purge.value.types : null);
    toast(`Đã xóa ${formatNumber(result.deleted)} dòng nhật ký`);
    cleaning.value = false;
    await load(1);
  } catch (e) {
    purge.value.error = e.message;
  } finally {
    purge.value.busy = false;
  }
}
const toggleType = (type) => {
  purge.value.types = purge.value.types.includes(type) ? purge.value.types.filter((t) => t !== type) : [...purge.value.types, type];
  purge.value.preview = null;
};
</script>

<template>
  <PageHeader title="Nhật ký hệ thống" subtitle="Thao tác quan trọng trên hệ thống: đăng nhập, đổi cấu hình, phân quyền, quản lý người dùng, xuất và nhập dữ liệu. Diễn biến của từng dự án nằm ở dòng thời gian của dự án.">
    <a class="btn" :href="logDownloadUrl(query)"><Icon name="download" :size="16" /> Tải CSV</a>
    <button class="btn" type="button" @click="openClean"><Icon name="trash-2" :size="16" /> Dọn dẹp</button>
  </PageHeader>

  <ListToolbar :search="search" v-model="filters" :filters="FILTERS" views="nhat-ky-he-thong" search-label="Tìm trong nội dung"
               placeholder="Từ khóa trong nội dung, mã đối tượng, người dùng" reload :loading="loading"
               @update:search="onSearch" @apply="load(1)" @reload="load(list.page)" />

  <section class="card overflow-hidden">
    <DataTable :columns="COLUMNS" :rows="list.data" :loading="loading" :error="error" label="Nhật ký hệ thống" storage-key="nhat-ky-he-thong"
               clickable :row-label="(row) => `${row.activity_type} ${formatDateTime(row.timestamp)}`" empty-icon="scroll-text"
               empty-title="Không có dòng nhật ký nào" empty-text="Thử bớt điều kiện lọc." @open="openEntry">
      <template #cell-activity_type="{ row }"><span class="badge badge-muted">{{ row.activity_type }}</span></template>
      <template #cell-reference_doctype="{ row }">
        {{ labelOf(row.reference_doctype) }}<span v-if="row.reference_name" class="block text-xs text-ink-muted">{{ row.reference_name }}</span>
      </template>
      <template #cell-description="{ row }"><span class="line-clamp-2 max-w-md" :title="row.description">{{ row.description }}</span></template>
    </DataTable>
    <p v-if="list.searched_from" class="m-0 border-t border-line px-4 py-2 text-sm text-ink-muted" role="status">Tìm trong nhật ký từ {{ formatDate(list.searched_from) }} trở lại đây. Chọn "Từ ngày" để tìm xa hơn.</p>
    <PaginationBar v-if="list.total" :page="list.page" :page-size="list.page_size" :total="list.total" :capped="Boolean(list.total_capped)" @change="load" />
  </section>

  <Drawer :open="Boolean(entry)" :title="entry ? `Nhật ký ${entry.name}` : ''" size="md" @close="entry = null">
    <dl v-if="entry" class="m-0 space-y-3 text-sm">
      <div><dt class="text-ink-muted">Thời gian</dt><dd class="m-0 font-medium">{{ formatDateTime(entry.timestamp) }}</dd></div>
      <div><dt class="text-ink-muted">Thao tác</dt><dd class="m-0 font-medium">{{ entry.activity_type }}</dd></div>
      <div><dt class="text-ink-muted">Người dùng</dt><dd class="m-0 font-medium">{{ entry.user }} <span class="text-ink-muted">{{ entry.ip_address }}</span></dd></div>
      <div><dt class="text-ink-muted">Đối tượng</dt><dd class="m-0 font-medium">{{ entry.reference_doctype }} {{ entry.reference_name }}</dd></div>
      <div><dt class="text-ink-muted">Nội dung</dt><dd class="m-0 whitespace-pre-wrap">{{ entry.description }}</dd></div>
      <div v-if="entry.data_json"><dt class="text-ink-muted">Dữ liệu kèm theo</dt><dd class="m-0"><pre v-scroll-region="'Dữ liệu kèm theo'" class="m-0 max-h-80 overflow-auto rounded-md bg-surface-muted p-3 text-xs">{{ prettyJson(entry.data_json) }}</pre></dd></div>
    </dl>
  </Drawer>

  <Drawer :open="cleaning" title="Dọn dẹp nhật ký" size="md" @close="cleaning = false">
    <div class="space-y-4">
      <p class="m-0 text-sm text-ink-soft">Xóa các dòng nhật ký cũ để giảm dung lượng. Luôn xem trước số dòng sẽ bị xóa; không dọn được nhật ký của 7 ngày gần nhất; việc dọn dẹp tự ghi lại vào nhật ký.</p>
      <p v-if="purge.error" class="whitespace-pre-line rounded-md bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{{ purge.error }}</p>
      <label class="block text-sm"><span class="label">Xóa các dòng trước ngày</span><input v-model="purge.before" class="input" type="date" :max="maxDate" @change="purge.preview = null" /></label>
      <fieldset class="space-y-1">
        <legend class="label">Chỉ các loại thao tác (không chọn: tất cả)</legend>
        <label v-for="t in options.activity_types" :key="t" class="mr-4 inline-flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" class="h-4 w-4 accent-[var(--pm-primary)]" :checked="purge.types.includes(t)" @change="toggleType(t)" /> {{ t }}
        </label>
      </fieldset>
      <button class="btn" type="button" :disabled="!purge.before" @click="preview"><Icon name="search" :size="16" /> Xem trước</button>
      <section v-if="purge.preview" class="card px-4 py-3" aria-live="polite">
        <p class="m-0 text-sm">Sẽ xóa <strong>{{ formatNumber(purge.preview.total) }}</strong> dòng<template v-if="purge.preview.total"> (từ {{ formatDateTime(purge.preview.oldest) }} đến {{ formatDateTime(purge.preview.newest) }})</template>.</p>
        <ul v-if="purge.preview.by_type.length" class="mb-0 mt-2 list-none space-y-1 p-0 text-sm text-ink-soft"><li v-for="t in purge.preview.by_type" :key="t.activity_type">{{ t.activity_type }}: {{ formatNumber(t.count) }}</li></ul>
        <label v-if="purge.preview.total" class="mt-3 block text-sm"><span class="label">Gõ lại số dòng ({{ purge.preview.total }}) để xác nhận</span><input v-model="purge.typed" class="input" type="text" inputmode="numeric" autocomplete="off" /></label>
      </section>
    </div>
    <template #footer>
      <button class="btn" type="button" @click="cleaning = false">Hủy</button>
      <button class="btn btn-danger" type="button" :disabled="!canPurge" @click="runPurge"><Icon :name="purge.busy ? 'loader' : 'trash-2'" :size="16" :spin="purge.busy" /> Xóa</button>
    </template>
  </Drawer>
</template>
