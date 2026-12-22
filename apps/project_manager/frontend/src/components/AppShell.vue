<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { boot } from "../lib/boot.js";
import { brand, logoFor, monogram } from "../lib/brand.js";
import { pageTitle } from "../lib/page.js";
import { theme, toggleTheme } from "../lib/prefs.js";
import ChangePasswordDialog from "./ChangePasswordDialog.vue";
import NotificationPrefsDialog from "./NotificationPrefsDialog.vue";
import CommandPalette from "./CommandPalette.vue";
import Icon from "./Icon.vue";
import NetworkStatus from "./NetworkStatus.vue";
import NotificationBell from "./NotificationBell.vue";
import SidebarNav from "./SidebarNav.vue";
import ToastHost from "./ToastHost.vue";
import UserMenu from "./UserMenu.vue";

const route = useRoute();
const menuOpen = ref(false);
const passwordOpen = ref(false);
const prefsOpen = ref(false);
const paletteOpen = ref(false);
const canSearch = computed(() => boot.nav.length > 0);

function onShortcut(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && canSearch.value) {
    event.preventDefault();
    paletteOpen.value = !paletteOpen.value;
  }
}
onMounted(() => window.addEventListener("keydown", onShortcut));
onBeforeUnmount(() => window.removeEventListener("keydown", onShortcut));
const title = computed(() => pageTitle.value || route.meta.title || "");

watch(() => route.fullPath, () => (menuOpen.value = false));
const logo = computed(() => logoFor(theme.value));
watch([title, () => brand.name], ([value, name]) => { document.title = value ? `${value} — ${name}` : name; }, { immediate: true });
</script>

<template>
  <div class="min-h-screen lg:pl-[272px]">
    <div v-if="menuOpen" class="fixed inset-0 z-30 bg-black/50 lg:hidden" @click="menuOpen = false"></div>
    <aside
      class="sidebar fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col transition-transform duration-200 lg:translate-x-0"
      :class="menuOpen ? 'translate-x-0' : '-translate-x-full'"
    >
      <div class="flex items-center gap-3 border-b border-line px-5 py-4">
        <img v-if="logo" :src="logo" alt="" class="h-9 max-w-[96px] shrink-0 object-contain" data-brand-logo />
        <span v-else class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-sm font-semibold text-on-primary" aria-hidden="true" data-brand-mark>
          {{ monogram(brand) }}
        </span>
        <div class="min-w-0">
          <p class="m-0 truncate text-sm font-semibold text-ink" :title="brand.name" data-brand-name>{{ brand.name }}</p>
          <p class="m-0 text-xs text-ink-muted">Quản lý dự án</p>
        </div>
      </div>
      <SidebarNav @navigate="menuOpen = false" />
    </aside>

    <div class="flex min-h-screen flex-col">
      <header class="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-surface px-4 py-2.5 sm:px-6">
        <button class="btn btn-ghost btn-icon lg:hidden" type="button" aria-label="Mở menu" @click="menuOpen = true">
          <Icon name="menu" />
        </button>
        <p class="m-0 min-w-0 flex-1 truncate text-sm font-medium text-ink-muted">{{ title }}</p>
        <button v-if="canSearch" class="btn hidden !min-h-0 gap-2 !py-1.5 text-ink-muted sm:inline-flex" type="button" aria-label="Đi tới màn hình (Ctrl K)" @click="paletteOpen = true">
          <Icon name="search" :size="15" /> Đi tới <kbd class="rounded border border-line px-1.5 text-xs">Ctrl K</kbd>
        </button>
        <button v-if="canSearch" class="btn btn-ghost btn-icon sm:hidden" type="button" aria-label="Tìm nhanh" @click="paletteOpen = true"><Icon name="search" /></button>
        <NetworkStatus />
        <NotificationBell />
        <button class="btn btn-ghost btn-icon" type="button" :aria-label="theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'" @click="toggleTheme">
          <Icon :name="theme === 'dark' ? 'sun' : 'moon'" />
        </button>
        <UserMenu @change-password="passwordOpen = true" @preferences="prefsOpen = true" />
      </header>
      <main class="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6">
        <slot />
      </main>
    </div>

    <CommandPalette :open="paletteOpen" @close="paletteOpen = false" />
    <ChangePasswordDialog :open="passwordOpen" @close="passwordOpen = false" />
    <NotificationPrefsDialog :open="prefsOpen" @close="prefsOpen = false" />
    <ToastHost />
  </div>
</template>

<style scoped>
.sidebar { background: var(--pm-sidebar-bg); border-right: 1px solid var(--pm-sidebar-border); }
</style>
