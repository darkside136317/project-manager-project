<script setup>
import Icon from "./Icon.vue";

defineProps({
  icon: { type: String, default: "inbox" },
  title: { type: String, required: true },
  text: { type: String, default: "" },
  compact: { type: Boolean, default: false }, // inside a small card: less room, a smaller icon
});
</script>

<template>
  <div class="flex flex-col items-center gap-2 px-6 text-center text-ink-muted" :class="compact ? 'py-6' : 'py-14'">
    <Icon :name="icon" :size="compact ? 24 : 36" class="text-ink-subtle" />
    <p class="m-0 font-medium text-ink" :class="compact ? 'text-sm' : 'text-base'">{{ title }}</p>
    <p v-if="text" class="m-0 max-w-sm text-sm">{{ text }}</p>
    <div v-if="$slots.default" class="mt-2"><slot /></div>
  </div>
</template>
