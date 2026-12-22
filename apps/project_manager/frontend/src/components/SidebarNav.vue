<script setup>
import { reactive, watch } from "vue";
import { useRoute } from "vue-router";
import { boot } from "../lib/boot.js";
import Icon from "./Icon.vue";

defineEmits(["navigate"]);
const route = useRoute();
const expanded = reactive({});
// The router lives under /pm, so a server route "/pm/danh-muc/x" is "/danh-muc/x" to it.
const toPath = (route) => route.replace(/^\/pm/, "") || "/";
const containsRoute = (group, path) => group.items.some((item) => {
  const target = toPath(item.route);
  return path === target || (target !== "/" && path.startsWith(`${target}/`));
});
const groupBadge = (group) => group.items.reduce((count, item) => count + Number(item.badge || 0), 0);
function toggleGroup(name) {
  const opening = !expanded[name];
  for (const group of boot.nav) expanded[group.group] = false;
  expanded[name] = opening;
}

watch(() => route.path, (path) => {
  for (const group of boot.nav) {
    expanded[group.group] = containsRoute(group, path);
  }
}, { immediate: true });
</script>

<template>
  <nav class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-4" aria-label="Điều hướng chính">
    <section v-for="(group, index) in boot.nav" :key="group.group">
      <h2 class="m-0">
        <button type="button" class="nav-group-toggle" :aria-expanded="Boolean(expanded[group.group])" :aria-controls="`nav-group-${index}`" @click="toggleGroup(group.group)">
          <span class="min-w-0 flex-1 truncate text-left">{{ group.group }}</span>
          <span v-if="groupBadge(group)" class="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-on-primary">{{ groupBadge(group) }}</span>
          <Icon name="chevron-right" :size="14" class="nav-group-chevron" :class="{ 'is-open': expanded[group.group] }" />
        </button>
      </h2>
      <div v-show="expanded[group.group]" :id="`nav-group-${index}`" class="pb-1">
      <RouterLink
        v-for="item in group.items"
        :key="item.route"
        v-slot="{ href, navigate, isActive, isExactActive }"
        :to="toPath(item.route)"
        custom
      >
        <a
          :href="href"
          class="nav-item"
          :class="{ 'is-active': toPath(item.route) === '/' ? isExactActive : isActive }"
          @click="(event) => { navigate(event); $emit('navigate'); }"
        >
          <Icon :name="item.icon" :size="18" />
          <span class="truncate">{{ item.label }}</span>
          <span v-if="item.badge" class="ml-auto rounded-full bg-primary px-2 text-xs font-semibold text-on-primary" :aria-label="`${item.badge} cần xử lý`">{{ item.badge }}</span>
        </a>
      </RouterLink>
      </div>
    </section>

  </nav>
</template>

<style scoped>
.nav-item {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.45rem 0.75rem;
  border-radius: var(--pm-radius-md);
  color: var(--pm-sidebar-ink);
  text-decoration: none;
  font-size: 0.875rem;
  border-left: 3px solid transparent;
  transition: background-color 0.15s, color 0.15s;
}
.nav-group-toggle {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 0.75rem 0.35rem;
  border: 0;
  border-radius: var(--pm-radius-md);
  background: transparent;
  color: var(--pm-sidebar-muted);
  cursor: pointer;
  font-size: 0.75rem;
  font-weight: 600;
}
.nav-group-toggle:hover { background: var(--pm-sidebar-hover); color: var(--pm-ink); }
.nav-group-toggle:focus-visible { outline: 2px solid var(--pm-focus); outline-offset: -2px; }
.nav-group-chevron { flex: none; transition: transform 0.15s; }
.nav-group-chevron.is-open { transform: rotate(90deg); }
.nav-item:hover { background: var(--pm-sidebar-hover); color: var(--pm-ink); }
.nav-item.is-active {
  background: var(--pm-sidebar-active-bg);
  color: var(--pm-sidebar-active-ink);
  border-left-color: var(--pm-primary);
  font-weight: 600;
}
</style>
