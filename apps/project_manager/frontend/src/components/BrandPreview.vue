<script setup>
import { computed } from "vue";
import { brand, monogram, palette, validHex } from "../lib/brand.js";
import { theme } from "../lib/prefs.js";
import Icon from "./Icon.vue";

// The top of the PM Settings screen: how the brand being edited looks (the page itself already shows the colours,
// lib/brand.js previewBrand) and whether the colour had to be changed to keep text readable.
const props = defineProps({
  record: { type: Object, required: true },
  canReset: { type: Boolean, default: false },
});
const emit = defineEmits(["reset"]);

const colour = computed(() => String(props.record.brand_color || "").trim());
const badColour = computed(() => Boolean(colour.value) && !validHex(colour.value));
const adjusted = computed(() => (validHex(colour.value) && palette(colour.value).adjusted ? palette(colour.value).light.primary : ""));
const name = computed(() => String(props.record.brand_name || "").trim() || brand.name);
const logo = computed(() => (theme.value === "dark" && props.record.logo_dark) || props.record.logo || "");
const mark = computed(() => {
  const short = String(props.record.brand_short || "").trim();
  return monogram({ name: name.value, short, short_custom: Boolean(short) });
});
</script>

<template>
  <div class="mb-6 rounded-lg border border-line p-4" data-brand-preview>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="section-title">Xem trước nhận diện</h3>
      <button v-if="canReset" class="btn btn-ghost btn-sm" type="button" @click="emit('reset')">
        <Icon name="refresh-cw" :size="15" /> Về mặc định
      </button>
    </div>
    <div class="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-[220px_minmax(0,1fr)]">
      <div class="preview-sidebar rounded-md p-3" aria-hidden="true">
        <div class="mb-3 flex items-center gap-2">
          <img v-if="logo" :src="logo" alt="" class="h-8 max-w-[80px] object-contain" />
          <span v-else class="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-primary text-xs font-semibold text-on-primary">{{ mark }}</span>
          <span class="truncate text-sm font-semibold text-ink">{{ name }}</span>
        </div>
        <div class="rounded-md bg-primary-soft px-2 py-1.5 text-sm font-medium text-primary">Dự án</div>
        <div class="px-2 py-1.5 text-sm text-ink-soft">Việc của tôi</div>
      </div>
      <div class="flex flex-wrap content-start items-center gap-2" aria-hidden="true">
        <span class="btn btn-primary">Nút chính</span>
        <span class="btn btn-soft">Nút phụ</span>
        <span class="text-sm font-medium text-primary underline">Liên kết</span>
        <span class="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">Đang chọn</span>
      </div>
    </div>
    <p v-if="badColour" class="mb-0 mt-3 text-sm text-danger" role="alert">Màu phải có dạng #RRGGBB, ví dụ #1d4ed8.</p>
    <p v-else-if="adjusted" class="mb-0 mt-3 text-sm text-warning" role="status" data-brand-adjusted>
      Màu {{ colour }} nhạt quá để chữ đọc rõ, hệ thống dùng bản đậm hơn <code>{{ adjusted }}</code>
      cho nút và chữ (tương phản tối thiểu 4,5:1).
    </p>
  </div>
</template>

<style scoped>
.preview-sidebar { background: var(--pm-sidebar-bg); border: 1px solid var(--pm-sidebar-border); }
</style>
