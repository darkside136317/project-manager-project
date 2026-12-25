<script setup>
import { computed, inject, onMounted, ref } from "vue";
import DataTable from "@pm/components/DataTable.vue";
import LoadingState from "@pm/components/LoadingState.vue";
import { moneyText, qtyText, site } from "./construction.js";

// Chi phí: per section and work item, the estimate (BOQ), the value of the work done, what it actually cost (materials,
// machines, labour) and the gap. Only for who may see the project's costs.
const { name: project } = inject("project");
const data = ref(null);
const error = ref("");
const total = computed(() => data.value?.total || {});
const tiles = computed(() => [
  { label: "Giá trị dự toán", value: total.value.estimate },
  { label: "Giá trị đã thi công", value: total.value.earned },
  { label: "Chi phí thực tế", value: total.value.actual },
  { label: "Chênh lệch (đã thi công − thực tế)", value: total.value.variance, tone: total.value.variance < 0 ? "text-danger" : "text-success" },
]);

const short = (value) => moneyText(value, { short: true });
const COLUMNS = [
  { key: "label", label: "Hạng mục, công tác", minWidth: "16rem" },
  { key: "estimate", label: "Dự toán", type: "money", format: short },
  { key: "earned", label: "Đã thi công", type: "money", format: short },
  { key: "material", label: "Vật tư", type: "money", format: short },
  { key: "machine", label: "Máy", type: "money", format: short },
  { key: "labour", label: "Nhân công", type: "money", format: short },
  { key: "actual", label: "Thực tế", type: "money", format: short },
  { key: "variance", label: "Chênh lệch", type: "money", format: short, fixed: true },
];

onMounted(async () => {
  try {
    data.value = await site.costs(project.value);
  } catch (e) {
    error.value = e.message;
  }
});
</script>

<template>
  <p v-if="error" class="rounded-md bg-surface-muted px-3 py-2 text-sm text-ink-muted" role="status">{{ error }}</p>
  <div v-else-if="data" class="space-y-4" data-costs>
    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div v-for="tile in tiles" :key="tile.label" class="card px-4 py-3">
        <span class="block text-xs text-ink-muted">{{ tile.label }}</span>
        <span class="text-lg font-semibold" :class="tile.tone">{{ moneyText(tile.value, { short: true }) }}</span>
      </div>
    </div>
    <p class="m-0 text-xs text-ink-muted">Vật tư {{ moneyText(total.material, { short: true }) }} · Máy {{ moneyText(total.machine, { short: true }) }}
      · Nhân công {{ moneyText(total.labour, { short: true }) }}. Vật tư tính theo giá xuất kho; máy theo ca × đơn giá ca; nhân công theo công đã xác nhận.</p>
    <section class="card overflow-hidden">
      <DataTable :columns="COLUMNS" :rows="data.rows" label="Chi phí theo hạng mục" storage-key="chi-phi" sticky-first :totals="total"
                 :row-class="(row) => (row.is_group ? 'is-group' : '')" :row-attrs="() => ({ 'data-cost-row': '' })"
                 empty-icon="wallet" empty-title="Chưa có hạng mục nào" empty-text="Lập BOQ để xem chi phí theo hạng mục.">
        <template #cell-label="{ row }">
          <span class="block" :style="{ paddingLeft: `${Math.max(0, (row.level || 1) - 1) * 0.9}rem` }">{{ row.label }}
            <span v-if="!row.is_group && row.planned_qty" class="block text-xs font-normal text-ink-muted">{{ qtyText(row.done_qty) }} / {{ qtyText(row.planned_qty, row.uom) }}</span></span>
        </template>
        <template #cell-variance="{ row }"><span :class="row.variance < 0 ? 'text-danger' : ''">{{ short(row.variance) }}</span></template>
      </DataTable>
    </section>
  </div>
  <LoadingState v-else variant="cards" />
</template>
