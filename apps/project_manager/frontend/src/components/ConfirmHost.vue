<script setup>
// Draws the question asked through lib/confirm.js confirmAction(); mounted once, in AppShell.
import { onBeforeUnmount } from "vue";
import { answer, pending, registerHost } from "../lib/confirm.js";
import ConfirmDialog from "./ConfirmDialog.vue";

const unregister = registerHost();
onBeforeUnmount(() => {
  answer(false);
  unregister();
});
</script>

<template>
  <ConfirmDialog :open="pending.open" :title="pending.title" :message="pending.message" :confirm-text="pending.confirmText"
                 :danger="pending.danger" @confirm="answer(true)" @cancel="answer(false)" />
</template>
