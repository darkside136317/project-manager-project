<script setup>
// The head of every page (M13 U6): title, a line under it, the page's actions on the right. The breadcrumb lives in the
// app frame; `back` is only for a parent the breadcrumb does not show (a form opened from its task).
import Icon from "./Icon.vue";

defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: "" },
  back: { type: [String, Object], default: "" }, // a route the page came from
  backLabel: { type: String, default: "" },
});
</script>

<template>
  <header class="page-header mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3" data-page-header>
    <div class="min-w-0 flex-1 basis-72">
      <RouterLink v-if="back" :to="back" class="mb-1 inline-flex max-w-full items-center gap-1 text-xs text-ink-muted no-underline hover:underline" data-page-back>
        <Icon name="chevron-left" :size="14" /><span class="truncate">{{ backLabel || "Quay lại" }}</span>
      </RouterLink>
      <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h1 class="m-0 break-words text-xl font-semibold tracking-tight">{{ title }}</h1>
        <slot name="meta" />
      </div>
      <p v-if="subtitle || $slots.subtitle" class="m-0 mt-1 text-sm text-ink-muted"><slot name="subtitle">{{ subtitle }}</slot></p>
    </div>
    <div v-if="$slots.default" class="flex flex-wrap items-center gap-2"><slot /></div>
  </header>
</template>
