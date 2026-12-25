<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { boot } from "../lib/boot.js";
import { brand, logoFor, monogram } from "../lib/brand.js";
import { folded, setFolded, trail } from "../lib/nav.js";
import { pageCrumbs, pageTitle } from "../lib/page.js";
import { theme } from "../lib/prefs.js";
import ChangePasswordDialog from "./ChangePasswordDialog.vue";
import NotificationPrefsDialog from "./NotificationPrefsDialog.vue";
import CommandPalette from "./CommandPalette.vue";
import ConfirmHost from "./ConfirmHost.vue";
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
// "Công việc › Dự án › Nhà xưởng": the page's own breadcrumb, or one made from the sidebar and the title
const crumbs = computed(() => pageCrumbs.value || trail(route.path, title.value));

watch(() => route.fullPath, () => (menuOpen.value = false));
const logo = computed(() => logoFor(theme.value));
watch([title, () => brand.name], ([value, name]) => { document.title = value ? `${value} — ${name}` : name; }, { immediate: true });
</script>

<template>
  <div class="min-h-screen" :class="folded ? 'lg:pl-[72px]' : 'lg:pl-[272px]'">
    <div v-if="menuOpen" class="fixed inset-0 z-30 bg-black/50 lg:hidden" @click="menuOpen = false"></div>
    <aside
      class="sidebar fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col transition-[transform,width] duration-200 lg:translate-x-0"
      :class="[menuOpen ? 'translate-x-0' : '-translate-x-full', folded ? 'lg:w-[72px]' : '']"
      :data-folded="folded ? 'true' : undefined"
    >
      <div class="flex h-14 shrink-0 items-center gap-3 border-b border-line px-5" :class="folded ? 'lg:justify-center lg:px-2' : ''">
        <img v-if="logo" :src="logo" alt="" class="h-9 max-w-[96px] shrink-0 object-contain" :class="folded ? 'lg:max-w-[48px]' : ''" data-brand-logo />
        <span v-else class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-sm font-semibold text-on-primary" aria-hidden="true" data-brand-mark>
          {{ monogram(brand) }}
        </span>
        <div class="min-w-0" :class="folded ? 'lg:hidden' : ''">
          <p class="m-0 truncate text-sm font-semibold text-ink" :title="brand.name" data-brand-name>{{ brand.name }}</p>
          <p class="m-0 text-xs text-ink-muted">Quản lý dự án</p>
        </div>
      </div>
      <SidebarNav :folded="folded" @navigate="menuOpen = false" />
      <div class="hidden shrink-0 border-t border-line p-2 lg:block">
        <button class="nav-fold" type="button" :aria-label="folded ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'"
          :title="folded ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'" :aria-expanded="!folded" @click="setFolded(!folded)">
          <Icon :name="folded ? 'panel-left-open' : 'panel-left-close'" :size="18" />
          <span v-if="!folded">Thu gọn</span>
        </button>
      </div>
    </aside>

    <div class="flex min-h-screen flex-col">
      <header class="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface px-4 sm:px-6">
        <button class="btn btn-ghost btn-icon lg:hidden" type="button" aria-label="Mở menu" @click="menuOpen = true">
          <Icon name="menu" />
        </button>
        <nav class="min-w-0 flex-1" aria-label="Vị trí">
          <ol class="m-0 flex min-w-0 list-none items-center gap-1 p-0 text-sm">
            <li v-for="(crumb, index) in crumbs" :key="index" class="flex min-w-0 items-center gap-1"
              :class="index < crumbs.length - 1 ? 'hidden shrink-0 sm:flex' : 'min-w-0'">
              <RouterLink v-if="crumb.to" :to="crumb.to" class="max-w-[220px] truncate text-ink-muted no-underline hover:text-ink hover:underline">{{ crumb.label }}</RouterLink>
              <span v-else class="truncate" :class="index === crumbs.length - 1 ? 'font-medium text-ink' : 'text-ink-muted'"
                :aria-current="index === crumbs.length - 1 ? 'page' : undefined">{{ crumb.label }}</span>
              <Icon v-if="index < crumbs.length - 1" name="chevron-right" :size="14" class="shrink-0 text-ink-subtle" />
            </li>
          </ol>
        </nav>
        <button v-if="canSearch" class="btn hidden !min-h-0 w-64 justify-start gap-2 !py-1.5 text-ink-muted md:inline-flex" type="button" aria-label="Tìm hoặc đi tới (Ctrl K)" @click="paletteOpen = true">
          <Icon name="search" :size="15" /> <span class="flex-1 text-left">Tìm hoặc đi tới…</span> <kbd class="rounded border border-line px-1.5 text-xs">Ctrl K</kbd>
        </button>
        <button v-if="canSearch" class="btn btn-ghost btn-icon md:hidden" type="button" aria-label="Tìm nhanh" @click="paletteOpen = true"><Icon name="search" /></button>
        <NetworkStatus />
        <NotificationBell />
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
    <ConfirmHost />
  </div>
</template>

<style scoped>
.sidebar { background: var(--pm-sidebar-bg); border-right: 1px solid var(--pm-sidebar-border); }
.nav-fold {
  display: flex; width: 100%; align-items: center; justify-content: center; gap: 0.5rem; padding: 0.45rem 0.75rem;
  border: 0; border-radius: var(--pm-radius-md); background: transparent; color: var(--pm-sidebar-muted);
  font-size: 0.8125rem; cursor: pointer;
}
.nav-fold:hover { background: var(--pm-sidebar-hover); color: var(--pm-ink); }
.nav-fold:focus-visible { outline: 2px solid var(--pm-focus); outline-offset: -2px; }
</style>
