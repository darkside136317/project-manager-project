<script setup>
import { onMounted, ref, watch } from "vue";
import DataTable from "../components/DataTable.vue";
import Icon from "../components/Icon.vue";
import PageHeader from "../components/PageHeader.vue";
import ReasonDialog from "../components/ReasonDialog.vue";
import StatusBadge from "../components/StatusBadge.vue";
import { api } from "../lib/api.js";
import { formatDateTime } from "../lib/format.js";
import { ALERT_OPEN, levelText, spaPath } from "../lib/health.js";
import { toast } from "../lib/toast.js";

// Cảnh báo của tôi: what the rules told me about, open ones first (highest escalation on top). "Đã biết" stops the
// escalation; the alert closes by itself once the condition is gone.
const TABS = [{ key: "open", label: "Đang mở" }, { key: "closed", label: "Đã hết" }];
const COLUMNS = [
  { key: "message", label: "Cảnh báo", minWidth: "20rem" },
  { key: "project_name", label: "Dự án", value: (row) => row.project_name || row.project || "" },
  { key: "state", label: "Trạng thái", type: "status", tone: "alert" },
  { key: "opened_on", label: "Lúc", type: "datetime" },
];
const tab = ref("open");
const rows = ref([]);
const openCount = ref(0);
const loading = ref(false);
const error = ref("");
const acknowledging = ref(null);
const busy = ref(false);
const dialogError = ref("");

async function load() {
  loading.value = true;
  error.value = "";
  try {
    const result = await api.alerts.mine(tab.value);
    rows.value = result.alerts;
    openCount.value = result.open;
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

async function acknowledge(note) {
  busy.value = true;
  dialogError.value = "";
  try {
    const updated = await api.alerts.acknowledge(acknowledging.value.name, note);
    rows.value = rows.value.map((row) => (row.name === updated.name ? { ...row, ...updated } : row));
    openCount.value = Math.max(0, openCount.value - 1);
    acknowledging.value = null;
    toast("Đã xác nhận: cảnh báo sẽ không leo thang nữa");
  } catch (e) {
    dialogError.value = e.message;
  } finally {
    busy.value = false;
  }
}

watch(tab, load);
onMounted(load);
</script>

<template>
  <PageHeader title="Cảnh báo" :subtitle="openCount ? `${openCount} cảnh báo đang mở chờ bạn xử lý` : 'Không có cảnh báo nào đang chờ bạn.'" />

  <div class="mb-4 flex gap-2" role="tablist" aria-label="Lọc cảnh báo">
    <button v-for="item in TABS" :key="item.key" class="btn" :class="{ 'btn-primary': tab === item.key }" type="button"
            role="tab" :aria-selected="tab === item.key" @click="tab = item.key">{{ item.label }}</button>
  </div>

  <section class="card overflow-hidden">
    <DataTable :columns="COLUMNS" :rows="rows" :loading="loading" :error="error" label="Cảnh báo của tôi" storage-key="canh-bao"
               :row-label="(row) => row.message" :row-attrs="() => ({ 'data-alert': '' })" empty-icon="bell-off"
               :empty-title="tab === 'open' ? 'Không có cảnh báo đang mở' : 'Chưa có cảnh báo nào đã hết'"
               empty-text="Cảnh báo đến từ các quy tắc: sắp đến hạn, quá hạn, nguy cơ trễ, chưa nhận việc...">
      <template #cell-message="{ row }">
        <span class="flex flex-wrap items-center gap-1.5 text-xs font-normal">
          <span class="badge badge-muted">{{ row.rule_type }}</span>
          <span v-if="levelText(row.level)" class="badge badge-warning"><Icon name="arrow-up" :size="12" /> {{ levelText(row.level) }}</span>
        </span>
        <span class="mt-1 block font-normal">{{ row.message }}</span>
      </template>
      <template #cell-state="{ row }">
        <StatusBadge :value="row.state" domain="alert" />
        <span v-if="row.acknowledged_by" class="block text-xs text-ink-muted">lúc {{ formatDateTime(row.acknowledged_on) }}</span>
      </template>
      <template #actions="{ row }">
        <RouterLink :to="spaPath(row.link)" class="btn btn-sm"><Icon name="external-link" :size="14" /> Mở</RouterLink>
        <button v-if="row.state === ALERT_OPEN" class="btn btn-sm" type="button" aria-label="Đã biết, đang xử lý"
                title="Đã biết, đang xử lý: cảnh báo thôi leo thang" @click="acknowledging = row">
          <Icon name="check" :size="14" /> Đã biết
        </button>
      </template>
    </DataTable>
  </section>

  <ReasonDialog :open="Boolean(acknowledging)" title="Xác nhận cảnh báo" :message="acknowledging?.message || ''"
                label="Ghi chú (không bắt buộc)" confirm-text="Xác nhận" :required="false" :busy="busy" :error="dialogError"
                @confirm="acknowledge" @cancel="acknowledging = null" />
</template>
