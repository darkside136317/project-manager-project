<script setup>
import { computed, ref } from "vue";
import { groupRuns } from "../lib/activity.js";
import { formatDateTime, truncate } from "../lib/format.js";

// A feed of activity with the runs of one person and kind folded into one line (lib/activity.js), `step` lines at a
// time and "Xem thêm" for the next ones. A line about a task emits `task` (the screen opens it its own way).
const props = defineProps({
  entries: { type: Array, default: () => [] },
  step: { type: Number, default: 10 },
  showProject: { type: Boolean, default: false }, // a feed of several projects names each line's project
  label: { type: String, default: "Hoạt động gần đây" },
});
const emit = defineEmits(["task"]);

const shown = ref(props.step);
const open = ref([]);
const runs = computed(() => groupRuns(props.entries, { byProject: props.showProject }));
const visible = computed(() => runs.value.slice(0, shown.value));
const isOpen = (run) => open.value.includes(run.id);
const toggle = (run) => { open.value = isOpen(run) ? open.value.filter((id) => id !== run.id) : [...open.value, run.id]; };
const text = (entry) => truncate(entry.content, 180);
</script>

<template>
  <div>
    <ul class="m-0 list-none space-y-2.5 p-0" :aria-label="label">
      <li v-for="run in visible" :key="run.id" class="text-sm" data-activity-run :data-count="run.count">
        <button v-if="run.first.task" class="text-left hover:underline" type="button" @click="emit('task', run.first.task)">
          <strong>{{ run.actor_name }}</strong> · <span class="font-medium">{{ run.first.task_label }}</span>: {{ text(run.first) }}
        </button>
        <span v-else><strong>{{ run.actor_name }}</strong> · {{ text(run.first) }}</span>
        <span class="ml-1 text-xs text-ink-muted">{{ run.type }} · {{ formatDateTime(run.first.creation) }}<template
          v-if="showProject && run.first.project_title"> · {{ run.first.project_title }}</template></span>
        <template v-if="run.count > 1">
          <button class="ml-1 text-xs font-medium text-primary hover:underline" type="button" :aria-expanded="isOpen(run)"
                  @click="toggle(run)">{{ isOpen(run) ? "Thu gọn" : `và ${run.count - 1} mục cùng loại` }}</button>
          <ul v-if="isOpen(run)" class="m-0 mt-1.5 list-none space-y-1 border-l-2 border-line py-0 pl-3 pr-0">
            <li v-for="entry in run.entries.slice(1)" :key="entry.name" class="text-sm">
              <button v-if="entry.task" class="text-left hover:underline" type="button" @click="emit('task', entry.task)">
                <span class="font-medium">{{ entry.task_label }}</span>: {{ text(entry) }}
              </button>
              <span v-else>{{ text(entry) }}</span>
              <span class="ml-1 text-xs text-ink-muted">{{ formatDateTime(entry.creation) }}</span>
            </li>
          </ul>
        </template>
      </li>
    </ul>
    <div v-if="runs.length > shown || $slots.default" class="mt-3 flex flex-wrap items-center gap-2">
      <button v-if="runs.length > shown" class="btn btn-sm" type="button" @click="shown += step">Xem thêm</button>
      <slot />
    </div>
  </div>
</template>
