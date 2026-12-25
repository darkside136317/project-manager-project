<script setup>
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import DataTable from "../components/DataTable.vue";
import Icon from "../components/Icon.vue";
import PageHeader from "../components/PageHeader.vue";
import { api } from "../lib/api.js";
import { spaPath } from "../lib/health.js";
import { APPROVALS_ROUTE, setBadge } from "../lib/nav.js";

// Chờ tôi duyệt (M13 U5): everything across the projects that waits for the user's decision, by kind (the hook
// pm_approvals). "Mở" goes to the screen that holds the buttons: the decision and its rules stay there.
const ALL = "tat-ca";
const COLUMNS = [
  { key: "title", label: "Nội dung", minWidth: "18rem" },
  { key: "label", label: "Loại" },
  { key: "project_title", label: "Dự án", value: (row) => row.project_title || row.project || "" },
  { key: "since", label: "Từ lúc", type: "datetime" },
];
const route = useRoute();
const router = useRouter();
const groups = ref([]);
const total = ref(0);
const loading = ref(false);
const error = ref("");
const tab = computed(() => String(route.query.loai || ALL));

const tabs = computed(() => [{ type: ALL, label: "Tất cả", count: total.value }, ...groups.value]);
const current = computed(() => groups.value.find((g) => g.type === tab.value) || null);
const rows = computed(() => {
  const chosen = current.value ? [current.value] : groups.value;
  const items = chosen.flatMap((g) => g.items.map((item) => ({ ...item, type: g.type, label: g.label, icon: g.icon,
    key: `${g.type}:${item.name || item.route}` })));
  return items.sort((a, b) => String(b.since || "").localeCompare(String(a.since || "")));
});
const hidden = computed(() => (current.value ? [current.value] : groups.value)
  .reduce((count, g) => count + Math.max(0, g.count - g.items.length), 0));

async function load() {
  loading.value = true;
  error.value = "";
  try {
    const result = await api.approvals();
    groups.value = result.groups;
    total.value = result.total;
    setBadge(APPROVALS_ROUTE, result.total);
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

const choose = (type) => router.replace({ query: { ...route.query, loai: type === ALL ? undefined : type } });
onMounted(load);
</script>

<template>
  <PageHeader title="Chờ tôi duyệt"
              :subtitle="total ? `${total} mục đang chờ bạn quyết định, ở mọi dự án bạn tham gia.` : 'Không có mục nào đang chờ bạn quyết định.'">
    <button class="btn" type="button" :disabled="loading" @click="load"><Icon name="refresh-cw" :size="16" /> Tải lại</button>
  </PageHeader>

  <div v-if="groups.length" class="mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Loại mục chờ duyệt">
    <button v-for="item in tabs" :key="item.type" class="btn shrink-0" :class="{ 'btn-primary': tab === item.type }" type="button"
            role="tab" :aria-selected="tab === item.type" :data-approval-tab="item.type" @click="choose(item.type)">
      {{ item.label }} <span class="rounded-full px-1.5 text-xs font-semibold" :class="tab === item.type ? 'bg-surface text-primary' : 'bg-surface-muted text-ink'">{{ item.count }}</span>
    </button>
  </div>

  <section class="card overflow-hidden">
    <DataTable :columns="COLUMNS" :rows="rows" row-key="key" :loading="loading" :error="error" label="Mục chờ tôi duyệt"
               storage-key="cho-duyet" :row-label="(row) => row.title" :row-attrs="(row) => ({ 'data-approval': row.type })"
               empty-icon="inbox" empty-title="Không có gì chờ bạn duyệt"
               empty-text="Công việc hoàn thành chờ duyệt, việc được giao, biểu mẫu, phát sinh, tài liệu... cần bạn quyết định sẽ hiện ở đây.">
      <template #cell-title="{ row }">
        <span class="flex items-start gap-2">
          <Icon :name="row.icon" :size="16" class="mt-0.5 shrink-0 text-ink-muted" />
          <span class="min-w-0">
            <span class="block font-medium">{{ row.title }}</span>
            <span v-if="row.note" class="block text-xs font-normal text-ink-muted">{{ row.note }}</span>
          </span>
        </span>
      </template>
      <template #actions="{ row }">
        <RouterLink :to="spaPath(row.route)" class="btn btn-sm" :aria-label="`Mở ${row.title}`"><Icon name="external-link" :size="14" /> Mở</RouterLink>
      </template>
    </DataTable>
    <p v-if="hidden" class="m-0 border-t border-line px-4 py-2 text-xs text-ink-muted">
      Mỗi loại hiện 20 mục mới nhất; còn {{ hidden }} mục cũ hơn, mở màn hình của loại đó để xem hết.
    </p>
  </section>
</template>
