<script setup>
import { badgeClass } from "../lib/tone.js";

// A state as a coloured label. The colour comes from lib/tone.js (the one place for it), looked up in `domain` first;
// `label` shows other words for the same state (a task's "Working" reads "Đang làm").
defineProps({
  value: { type: String, default: "" },
  domain: { type: String, default: "" },
  label: { type: String, default: "" },
});
</script>

<template>
  <span v-if="value" :class="badgeClass(value, domain)">{{ label || value }}</span>
</template>
