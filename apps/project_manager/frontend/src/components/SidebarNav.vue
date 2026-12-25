<script setup>
import { computed, watch } from "vue";
import { useRoute } from "vue-router";
import { boot } from "../lib/boot.js";
import { badgeOf, navEntry, openGroups, pinned, projectPath, recentProjects, setGroupOpen, toPath } from "../lib/nav.js";
import Icon from "./Icon.vue";

// The sidebar: the person's pinned and recent projects, then the server's groups (boot.nav). Groups stay open until
// closed (remembered in this browser). Folded on a computer (lib/nav.js folded), it shows every screen as an icon.
defineProps({ folded: { type: Boolean, default: false } });
defineEmits(["navigate"]);
const route = useRoute();

const groupBadge = (group) => group.items.reduce((count, item) => count + badgeOf(item), 0);
const isOpen = (group) => openGroups.value.includes(group.group);
const projectActive = (name) => route.path === projectPath(name) || route.path.startsWith(`${projectPath(name)}/`);
const healthDot = { "Đỏ": "bg-danger", "Vàng": "bg-warning", "Xanh": "bg-success" };
const hasProjects = computed(() => pinned.value.length > 0 || recentProjects.value.length > 0);

// the group of the screen on show opens (others keep their state)
watch(() => route.path, (path) => {
  const entry = navEntry(path);
  if (entry && !openGroups.value.includes(entry.group)) setGroupOpen(entry.group, true);
}, { immediate: true });
</script>

<template>
  <nav class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-4" :class="folded ? 'lg:px-2' : ''" aria-label="Điều hướng chính">
    <section v-if="pinned.length" :class="folded ? 'lg:hidden' : ''" aria-labelledby="nav-pinned" data-nav-pinned>
      <h2 id="nav-pinned" class="nav-heading">Dự án ghim</h2>
      <RouterLink v-for="row in pinned" :key="row.name" :to="projectPath(row.name)" class="nav-item"
        :class="{ 'is-active': projectActive(row.name) }" :title="row.project_name" @click="$emit('navigate')">
        <span class="h-2 w-2 shrink-0 rounded-full" :class="healthDot[row.pm_health] || 'bg-line'" aria-hidden="true"></span>
        <span class="min-w-0 truncate">{{ row.project_name }}</span>
        <span v-if="row.pm_health" class="sr-only">, sức khỏe {{ row.pm_health }}</span>
      </RouterLink>
    </section>
    <section v-if="recentProjects.length" :class="folded ? 'lg:hidden' : ''" aria-labelledby="nav-recent" data-nav-recent>
      <h2 id="nav-recent" class="nav-heading">Gần đây</h2>
      <RouterLink v-for="row in recentProjects" :key="row.name" :to="projectPath(row.name)" class="nav-item"
        :class="{ 'is-active': projectActive(row.name) }" :title="row.label" @click="$emit('navigate')">
        <Icon name="history" :size="16" />
        <span class="min-w-0 truncate">{{ row.label }}</span>
      </RouterLink>
    </section>
    <hr v-if="hasProjects" class="my-2 border-line" :class="folded ? 'lg:hidden' : ''">

    <section v-for="(group, index) in boot.nav" :key="group.group" :class="folded ? 'lg:border-b lg:border-line lg:pb-1 lg:last:border-b-0' : ''">
      <h2 class="m-0" :class="folded ? 'lg:hidden' : ''">
        <button type="button" class="nav-group-toggle" :aria-expanded="isOpen(group)" :aria-controls="`nav-group-${index}`" @click="setGroupOpen(group.group, !isOpen(group))">
          <span class="min-w-0 flex-1 truncate text-left">{{ group.group }}</span>
          <span v-if="groupBadge(group)" class="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-on-primary">{{ groupBadge(group) }}</span>
          <Icon name="chevron-right" :size="14" class="nav-group-chevron" :class="{ 'is-open': isOpen(group) }" />
        </button>
      </h2>
      <div :id="`nav-group-${index}`" class="pb-1" :class="[isOpen(group) ? '' : 'hidden', folded ? 'lg:block' : '']">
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
          :class="{ 'is-active': toPath(item.route) === '/' ? isExactActive : isActive, 'lg:justify-center lg:px-0': folded }"
          :title="folded ? item.label : undefined"
          :aria-label="folded && badgeOf(item) ? `${item.label}, ${badgeOf(item)} cần xử lý` : undefined"
          @click="(event) => { navigate(event); $emit('navigate'); }"
        >
          <span class="relative shrink-0">
            <Icon :name="item.icon" :size="18" />
            <span v-if="folded && badgeOf(item)" class="nav-dot hidden lg:block" aria-hidden="true"></span>
          </span>
          <span class="truncate" :class="folded ? 'lg:sr-only' : ''">{{ item.label }}</span>
          <span v-if="badgeOf(item)" class="ml-auto rounded-full bg-primary px-2 text-xs font-semibold text-on-primary" :class="folded ? 'lg:hidden' : ''" :aria-label="`${badgeOf(item)} cần xử lý`">{{ badgeOf(item) }}</span>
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
.nav-heading {
  margin: 0;
  padding: 0.55rem 0.75rem 0.35rem;
  color: var(--pm-sidebar-muted);
  font-size: 0.75rem;
  font-weight: 600;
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
.nav-dot {
  position: absolute; top: -2px; right: -3px; width: 7px; height: 7px; border-radius: 9999px;
  background: var(--pm-primary); box-shadow: 0 0 0 2px var(--pm-sidebar-bg);
}
</style>
