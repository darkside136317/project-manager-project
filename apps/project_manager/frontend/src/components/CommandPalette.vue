<script setup>
import { computed, nextTick, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { api } from "../lib/api.js";
import { boot } from "../lib/boot.js";
import { debounce } from "../lib/format.js";
import { fold, pathOf, pinned, projectPath, recent, toPath } from "../lib/nav.js";
import Icon from "./Icon.vue";

// Ctrl/Cmd+K: the pinned projects, what was opened lately, any screen of the sidebar, and projects found by name or
// code. Typing without accents finds accented names ("nha xuong" finds "Nhà xưởng").
const props = defineProps({ open: { type: Boolean, default: false } });
const emit = defineEmits(["close"]);
const router = useRouter();

const query = ref("");
const input = ref(null);
const active = ref(0);
const found = ref([]);

const screens = computed(() => boot.nav.flatMap((group) => group.items.map((item) => ({ label: item.label, icon: item.icon, hint: group.group, to: toPath(item.route) }))));
const pins = computed(() => pinned.value.map((row) => ({ label: row.project_name, hint: row.pm_code || "", icon: "pin", to: projectPath(row.name), key: `p:${row.name}` })));
const lately = computed(() => recent.value.map((row) => ({ label: row.label, hint: row.hint, icon: row.kind === "task" ? "clipboard-check" : "history", to: pathOf(row), key: `${row.kind === "task" ? "t" : "p"}:${row.name}` })));

const matches = (entry, needle) => !needle || fold(`${entry.label} ${entry.hint || ""}`).includes(needle);

const entries = computed(() => {
  const needle = fold(query.value.trim());
  const seen = new Set();
  const out = [];
  const add = (group, list, limit, filtered = true) => {
    for (const entry of (filtered ? list.filter((item) => matches(item, needle)) : list).slice(0, limit)) {
      const key = entry.key || entry.to;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ ...entry, group });
    }
  };
  add("Dự án ghim", pins.value, 5);
  add("Gần đây", lately.value, needle ? 5 : 6);
  add("Đi tới", screens.value, 8);
  if (needle) add("Dự án", found.value, 6, false); // the server already matched them
  return out;
});

let asked = 0;
const searchProjects = debounce(async (text) => {
  const ticket = ++asked;
  try {
    const data = await api.projects.list({ search: text, limit: 6 });
    if (ticket !== asked) return;
    found.value = (data.rows || []).map((row) => ({ label: row.project_name, hint: row.pm_code || "", icon: "folder-kanban", to: projectPath(row.name), key: `p:${row.name}` }));
  } catch {
    if (ticket === asked) found.value = [];
  }
}, 250);

watch(query, (text) => {
  active.value = 0;
  const value = text.trim();
  if (value.length >= 2) searchProjects(value);
  else {
    asked += 1;
    found.value = [];
  }
});
watch(() => props.open, async (open) => {
  if (!open) return;
  query.value = "";
  active.value = 0;
  await nextTick();
  input.value?.focus();
});

function go(entry) {
  emit("close");
  router.push(entry.to);
}
function onKey(event) {
  if (event.key === "Escape") emit("close");
  else if (event.key === "ArrowDown") { event.preventDefault(); active.value = Math.min(entries.value.length - 1, active.value + 1); }
  else if (event.key === "ArrowUp") { event.preventDefault(); active.value = Math.max(0, active.value - 1); }
  else if (event.key === "Enter" && entries.value[active.value]) { event.preventDefault(); go(entries.value[active.value]); }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[70] grid place-items-start justify-items-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Tìm nhanh">
      <div class="absolute inset-0 bg-black/50" @click="emit('close')"></div>
      <div class="card relative w-full max-w-xl overflow-hidden shadow-pop" @keydown="onKey">
        <div class="flex items-center gap-3 border-b border-line px-4">
          <Icon name="search" class="text-ink-muted" />
          <input ref="input" v-model="query" class="h-12 flex-1 border-0 bg-transparent text-base outline-none" type="text" placeholder="Tìm dự án hoặc đi tới màn hình..." aria-label="Tìm nhanh" role="combobox" aria-expanded="true" aria-controls="palette-results" autocomplete="off" />
          <kbd class="rounded border border-line px-1.5 py-0.5 text-xs text-ink-muted">Esc</kbd>
        </div>
        <ul id="palette-results" class="m-0 max-h-[52vh] list-none overflow-y-auto p-2" role="listbox" aria-label="Kết quả">
          <template v-for="(entry, index) in entries" :key="entry.group + (entry.key || entry.to)">
            <li v-if="index === 0 || entries[index - 1].group !== entry.group" class="px-3 pb-1 pt-2 text-xs font-semibold text-ink-muted" role="presentation">{{ entry.group }}</li>
            <li
              role="option"
              :aria-selected="index === active"
              class="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm"
              :class="index === active ? 'bg-primary-soft' : ''"
              @mouseenter="active = index"
              @click="go(entry)"
            >
              <Icon :name="entry.icon" :size="17" class="shrink-0 text-ink-muted" />
              <span class="min-w-0 flex-1"><span class="block truncate font-medium">{{ entry.label }}</span><span v-if="entry.hint" class="block truncate text-xs text-ink-muted">{{ entry.hint }}</span></span>
              <Icon v-if="index === active" name="corner-down-left" :size="14" class="text-ink-muted" />
            </li>
          </template>
          <li v-if="!entries.length" class="px-3 py-6 text-center text-sm text-ink-muted">Không có kết quả</li>
        </ul>
      </div>
    </div>
  </Teleport>
</template>
