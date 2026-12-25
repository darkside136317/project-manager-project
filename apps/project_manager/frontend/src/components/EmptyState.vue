<script setup>
import { computed } from "vue";
import Icon from "./Icon.vue";

const props = defineProps({
  icon: { type: String, default: "inbox" },
  title: { type: String, required: true },
  text: { type: String, default: "" },
  compact: { type: Boolean, default: false }, // inside a small card: less room, a smaller icon
  heading: { type: Number, default: 0 }, // the title as a heading of this level (1 on a page of its own: not found, no right)
});
const titleTag = computed(() => (props.heading >= 1 && props.heading <= 6 ? `h${props.heading}` : "p"));
</script>

<template>
  <div class="flex flex-col items-center gap-2 px-6 text-center text-ink-muted" :class="compact ? 'py-6' : 'py-14'" data-empty>
    <Icon :name="icon" :size="compact ? 24 : 36" class="text-ink-subtle" />
    <component :is="titleTag" class="m-0 font-medium text-ink" :class="heading === 1 ? 'text-xl font-semibold' : compact ? 'text-sm' : 'text-base'">{{ title }}</component>
    <p v-if="text" class="m-0 max-w-sm text-sm">{{ text }}</p>
    <div v-if="$slots.default" class="mt-2 flex flex-wrap justify-center gap-2"><slot /></div>
  </div>
</template>
