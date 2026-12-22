<script setup>
import { computed } from "vue";
import { validHex } from "../lib/brand.js";
import { selectOptions } from "../lib/doctype.js";
import Icon from "./Icon.vue";
import ImageInput from "./ImageInput.vue";
import LinkSelect from "./LinkSelect.vue";
import RichText from "./RichText.vue";
import TableInput from "./TableInput.vue";

const props = defineProps({
  field: { type: Object, required: true },
  modelValue: { default: "" },
  readOnly: { type: Boolean, default: false },
  error: { type: String, default: "" },
  linkFilters: { type: Object, default: null },
  // the record the field belongs to: an "Attach Image" field uploads its picture onto it
  doctype: { type: String, default: "" },
  docname: { type: String, default: "" },
});
const emit = defineEmits(["update:modelValue"]);

const id = computed(() => `f-${props.field.fieldname}`);
const disabled = computed(() => props.readOnly || props.field.read_only);
const invalid = computed(() => Boolean(props.error));
// the error (or else the help text) is read with the control, and the control says when it is required or wrong
const messageId = computed(() => (props.error || props.field.description ? `${id.value}-msg` : undefined));
const aria = computed(() => ({
  "aria-describedby": messageId.value,
  "aria-invalid": invalid.value ? "true" : undefined,
  "aria-required": props.field.reqd && !disabled.value ? "true" : undefined,
}));
const inputType = computed(() => {
  const { fieldtype, options } = props.field;
  if (fieldtype === "Int" || fieldtype === "Float") return "number";
  if (fieldtype === "Date") return "date";
  if (fieldtype === "Datetime") return "datetime-local";
  if (options === "Email") return "email";
  if (options === "Phone") return "tel";
  if (options === "URL") return "url";
  return "text";
});
const multiline = computed(() => ["Small Text", "Text", "Long Text"].includes(props.field.fieldtype));

function onNumber(event) {
  const raw = event.target.value;
  emit("update:modelValue", raw === "" ? null : Number(raw));
}
const datetimeValue = computed(() => String(props.modelValue || "").replace(" ", "T").slice(0, 16));
</script>

<template>
  <TableInput
    v-if="field.fieldtype === 'Table'"
    :field="field" :model-value="modelValue || []" :disabled="disabled" :error="error"
    @update:model-value="emit('update:modelValue', $event)"
  />
  <div v-else>
    <label v-if="field.fieldtype !== 'Check'" :for="id" class="label">
      {{ field.label }}<span v-if="field.reqd" class="text-danger" aria-hidden="true"> *</span>
    </label>

    <label v-if="field.fieldtype === 'Check'" :for="id" class="flex cursor-pointer items-center gap-2 py-2 text-sm font-medium">
      <input
        :id="id"
        v-bind="aria"
        type="checkbox"
        class="h-4 w-4 accent-[var(--pm-primary)]"
        :checked="Boolean(modelValue)"
        :disabled="disabled"
        @change="emit('update:modelValue', $event.target.checked ? 1 : 0)"
      />
      {{ field.label }}
    </label>

    <select
      v-else-if="field.fieldtype === 'Select'"
      :id="id"
      v-bind="aria"
      class="input"
      :class="{ 'is-invalid': invalid }"
      :value="modelValue ?? ''"
      :disabled="disabled"
      @change="emit('update:modelValue', $event.target.value)"
    >
      <option v-for="option in selectOptions(field)" :key="option" :value="option">{{ option || '— Chọn —' }}</option>
    </select>

    <LinkSelect
      v-else-if="field.fieldtype === 'Link'"
      :input-id="id"
      :model-value="modelValue || ''"
      :doctype="field.options"
      :filters="linkFilters"
      :disabled="disabled"
      :invalid="invalid"
      :clearable="!field.reqd"
      @update:model-value="emit('update:modelValue', $event)"
    />

    <div v-else-if="field.fieldtype === 'Color'" class="flex items-center gap-2">
      <input
        type="color"
        class="color-swatch"
        :value="validHex(modelValue) ? modelValue : '#ffffff'"
        :disabled="disabled"
        :aria-label="`${field.label}: bảng màu`"
        @input="emit('update:modelValue', $event.target.value)"
      />
      <input
        :id="id"
        v-bind="aria"
        class="input max-w-[10rem] font-mono"
        :class="{ 'is-invalid': invalid }"
        :value="modelValue ?? ''"
        :disabled="disabled"
        placeholder="#rrggbb"
        maxlength="7"
        autocomplete="off"
        spellcheck="false"
        @input="emit('update:modelValue', $event.target.value.trim())"
      />
      <button v-if="modelValue && !disabled" class="btn btn-ghost btn-icon" type="button" :aria-label="`Bỏ ${field.label.toLowerCase()}`" @click="emit('update:modelValue', '')">
        <Icon name="x" :size="16" />
      </button>
    </div>

    <ImageInput
      v-else-if="field.fieldtype === 'Attach Image'"
      :input-id="id"
      :model-value="modelValue || ''"
      :doctype="doctype"
      :docname="docname"
      :fieldname="field.fieldname"
      :label="field.label"
      :disabled="disabled"
      @update:model-value="emit('update:modelValue', $event)"
    />

    <RichText
      v-else-if="field.fieldtype === 'Text Editor'"
      :input-id="id"
      :model-value="modelValue || ''"
      :disabled="disabled"
      @update:model-value="emit('update:modelValue', $event)"
    />

    <textarea
      v-else-if="multiline"
      :id="id"
      v-bind="aria"
      class="input"
      :class="{ 'is-invalid': invalid }"
      :value="modelValue ?? ''"
      :disabled="disabled"
      rows="3"
      @input="emit('update:modelValue', $event.target.value)"
    ></textarea>

    <input
      v-else-if="field.fieldtype === 'Int' || field.fieldtype === 'Float'"
      :id="id"
      v-bind="aria"
      class="input"
      :class="{ 'is-invalid': invalid }"
      type="number"
      :step="field.fieldtype === 'Int' ? 1 : 'any'"
      :value="modelValue ?? ''"
      :disabled="disabled"
      @input="onNumber"
    />

    <input
      v-else-if="field.fieldtype === 'Datetime'"
      :id="id"
      v-bind="aria"
      class="input"
      :class="{ 'is-invalid': invalid }"
      type="datetime-local"
      :value="datetimeValue"
      :disabled="disabled"
      @input="emit('update:modelValue', $event.target.value.replace('T', ' '))"
    />

    <input
      v-else
      :id="id"
      v-bind="aria"
      class="input"
      :class="{ 'is-invalid': invalid }"
      :type="inputType"
      :value="modelValue ?? ''"
      :disabled="disabled"
      :autocomplete="inputType === 'email' ? 'email' : 'off'"
      @input="emit('update:modelValue', $event.target.value)"
    />

    <p v-if="error" :id="messageId" class="mt-1 text-xs text-danger" role="alert">{{ error }}</p>
    <p v-else-if="field.description" :id="messageId" class="mt-1 text-xs text-ink-muted">{{ field.description }}</p>
  </div>
</template>

<style scoped>
.color-swatch {
  width: 3rem;
  height: var(--pm-control-h);
  flex-shrink: 0;
  cursor: pointer;
  border: 1px solid var(--pm-border);
  border-radius: var(--pm-radius-sm);
  background: var(--pm-surface);
  padding: 3px;
}
</style>
