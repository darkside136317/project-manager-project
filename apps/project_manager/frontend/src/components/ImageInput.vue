<script setup>
import { ref } from "vue";
import { api } from "../lib/api.js";
import Icon from "./Icon.vue";

// An "Attach Image" field (a logo): shows the picture, uploads a new one (api.crud.upload_image checks the type, the
// size and the right to edit the record) and hands the form its URL; the record keeps it when the form is saved.
const props = defineProps({
  inputId: { type: String, required: true },
  modelValue: { type: String, default: "" },
  doctype: { type: String, default: "" },
  docname: { type: String, default: "" },
  fieldname: { type: String, required: true },
  label: { type: String, default: "" },
  disabled: { type: Boolean, default: false },
});
const emit = defineEmits(["update:modelValue"]);

const TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;
const busy = ref(false);
const error = ref("");

async function choose(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  error.value = "";
  if (!TYPES.includes(file.type)) return (error.value = "Chỉ nhận ảnh PNG, JPG hoặc WebP.");
  if (file.size > MAX_BYTES) return (error.value = "Ảnh lớn quá 2 MB.");
  const form = new FormData();
  form.append("doctype", props.doctype);
  form.append("name", props.docname);
  form.append("fieldname", props.fieldname);
  form.append("file", file, file.name);
  busy.value = true;
  try {
    emit("update:modelValue", (await api.uploadImage(form)).file_url);
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-3">
    <span class="image-well grid h-16 w-28 shrink-0 place-items-center overflow-hidden rounded-md border border-line">
      <img v-if="modelValue" :src="modelValue" :alt="label" class="max-h-14 max-w-[104px] object-contain" data-image-preview />
      <Icon v-else name="image" :size="20" class="text-ink-subtle" />
    </span>
    <template v-if="!disabled">
      <p v-if="!docname" class="m-0 text-sm text-ink-muted">Lưu bản ghi trước rồi tải ảnh.</p>
      <template v-else>
        <label class="btn btn-soft btn-sm cursor-pointer" :class="{ 'pointer-events-none opacity-60': busy }">
          <Icon :name="busy ? 'loader' : 'upload'" :size="15" :spin="busy" /> {{ modelValue ? "Đổi ảnh" : "Tải ảnh" }}
          <input :id="inputId" type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" :disabled="busy" @change="choose" />
        </label>
        <button v-if="modelValue" class="btn btn-ghost btn-sm" type="button" @click="emit('update:modelValue', '')">
          <Icon name="x" :size="15" /> Bỏ ảnh
        </button>
      </template>
    </template>
    <p v-if="error" class="m-0 w-full text-xs text-danger" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
/* a light checkerboard, so a logo with a transparent background still shows */
.image-well {
  background-color: var(--pm-surface);
  background-image: linear-gradient(45deg, var(--pm-surface-muted) 25%, transparent 25%, transparent 75%, var(--pm-surface-muted) 75%),
    linear-gradient(45deg, var(--pm-surface-muted) 25%, transparent 25%, transparent 75%, var(--pm-surface-muted) 75%);
  background-position: 0 0, 6px 6px;
  background-size: 12px 12px;
}
</style>
