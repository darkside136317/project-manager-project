<script setup>
// What a screen shows while its data loads (M13 U6): grey bars in the shape of what is coming, in place of a spinner and
// "Đang tải...". Screen readers hear "Đang tải…" once (role status).
//   lines: a block of text; cards: a row of figures above a block (a tab's summary cards); form: label + field pairs.
import { computed } from "vue";

const props = defineProps({
  variant: { type: String, default: "lines" }, // lines | cards | form
  rows: { type: Number, default: 4 },
  label: { type: String, default: "Đang tải…" },
});
const WIDTHS = ["92%", "76%", "84%", "64%", "88%", "70%"];
const lines = computed(() => Array.from({ length: Math.max(1, props.rows) }, (_, index) => WIDTHS[index % WIDTHS.length]));
</script>

<template>
  <div class="loading-state" role="status" aria-live="polite" :data-loading="variant">
    <span class="sr-only">{{ label }}</span>
    <div v-if="variant === 'cards'" class="space-y-4" aria-hidden="true">
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div v-for="index in 4" :key="index" class="card space-y-2 px-4 py-3">
          <span class="skeleton block h-3 w-2/3"></span>
          <span class="skeleton block h-5 w-1/2"></span>
        </div>
      </div>
      <div class="card space-y-3 p-4">
        <span v-for="(width, index) in lines" :key="index" class="skeleton block h-3.5" :style="{ width }"></span>
      </div>
    </div>
    <div v-else-if="variant === 'form'" class="space-y-4" aria-hidden="true">
      <div v-for="index in rows" :key="index" class="space-y-1.5">
        <span class="skeleton block h-3 w-28"></span>
        <span class="skeleton block h-9 w-full"></span>
      </div>
    </div>
    <div v-else class="space-y-3 py-2" aria-hidden="true">
      <span v-for="(width, index) in lines" :key="index" class="skeleton block h-3.5" :style="{ width }"></span>
    </div>
  </div>
</template>
