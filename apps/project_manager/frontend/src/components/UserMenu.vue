<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { call } from "../lib/api.js";
import { boot, initials } from "../lib/boot.js";
import Icon from "./Icon.vue";
import { clearOfflineData } from "../lib/pwa.js";
import { forgetRecent } from "../lib/nav.js";
import { density, theme, toggleDensity, toggleTheme } from "../lib/prefs.js";

const emit = defineEmits(["change-password", "preferences"]);
const open = ref(false);
const root = ref(null);

function onDocumentClick(event) {
  if (root.value && !root.value.contains(event.target)) open.value = false;
}
onMounted(() => document.addEventListener("click", onDocumentClick));
onBeforeUnmount(() => document.removeEventListener("click", onDocumentClick));

async function logout() {
  try {
    await clearOfflineData();
    forgetRecent();
    await call("logout", {}, { post: true });
  } finally {
    window.location.assign("/login?redirect-to=/pm");
  }
}
</script>

<template>
  <div ref="root" class="relative">
    <!-- named by its words, "Tài khoản: <name>", the name visible from the tablet width (WCAG 2.5.3 label in name) -->
    <button class="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-muted" type="button" :aria-expanded="open" aria-haspopup="menu" @click="open = !open">
      <span class="grid h-8 w-8 place-items-center rounded-full bg-primary text-xs font-semibold text-on-primary" aria-hidden="true">{{ initials(boot.user.full_name) }}</span>
      <span class="sr-only">Tài khoản: </span>
      <span class="sr-only text-sm font-medium sm:not-sr-only sm:block sm:max-w-[160px] sm:truncate">{{ boot.user.full_name }}</span>
      <Icon name="chevron-down" :size="14" class="text-ink-muted" />
    </button>
    <div v-if="open" class="card absolute right-0 z-40 mt-2 w-64 py-1 shadow-pop" role="menu">
      <div class="border-b border-line px-4 py-3">
        <p class="m-0 truncate text-sm font-semibold">{{ boot.user.full_name }}</p>
        <p class="m-0 truncate text-xs text-ink-muted">{{ boot.user.name }}</p>
      </div>
      <button class="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-surface-muted" type="button" role="menuitem" @click="open = false; emit('change-password')">
        <Icon name="key-round" :size="16" /> Đổi mật khẩu
      </button>
      <button class="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-surface-muted" type="button" role="menuitem" @click="open = false; emit('preferences')">
        <Icon name="bell" :size="16" /> Tùy chọn thông báo
      </button>
      <button class="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-surface-muted" type="button" role="menuitemcheckbox" :aria-checked="theme === 'dark'" @click="toggleTheme">
        <Icon name="moon" :size="16" /> Giao diện tối
        <Icon v-if="theme === 'dark'" name="check" :size="16" class="ml-auto text-primary" />
      </button>
      <button class="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-surface-muted" type="button" role="menuitemcheckbox" :aria-checked="density === 'compact'" @click="toggleDensity">
        <Icon name="sliders" :size="16" /> Hiển thị gọn
        <Icon v-if="density === 'compact'" name="check" :size="16" class="ml-auto text-primary" />
      </button>
      <a class="flex items-center gap-2 px-4 py-2 text-sm text-ink no-underline hover:bg-surface-muted" href="/desk" role="menuitem">
        <Icon name="external-link" :size="16" /> ERPNext Desk
      </a>
      <button class="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-danger hover:bg-surface-muted" type="button" role="menuitem" @click="logout">
        <Icon name="log-out" :size="16" /> Đăng xuất
      </button>
    </div>
  </div>
</template>
