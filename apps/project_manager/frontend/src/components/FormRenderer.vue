<script setup>
import { isVisible } from "../lib/doctype.js";
import FieldInput from "./FieldInput.vue";

// Draws a form from the layout the server derived from the DocType (sections of columns).
// The record is edited in place (v-model on a reactive object).
const props = defineProps({
  meta: { type: Object, required: true },
  record: { type: Object, required: true },
  errors: { type: Object, default: () => ({}) },
  editing: { type: Boolean, default: false },
  readOnly: { type: Boolean, default: false },
  linkFilters: { type: Function, default: () => null },
});

const byName = (name) => props.meta.fields.find((f) => f.fieldname === name);
// The name of a record built from one of its fields is fixed once the record exists.
// A field can also lock itself once the record reaches a state (a completed inventory): `read_only_depends_on`.
const locked = (field) => props.readOnly
  || (props.editing && field.fieldname === props.meta.name_field)
  || Boolean(field.read_only_depends_on && isVisible(field.read_only_depends_on, props.record));
// Fields and sections whose `depends_on` is not met stay out of the form.
const visible = (names) => names.map(byName).filter((f) => f && isVisible(f.depends_on, props.record));
const columnsOf = (section) => section.columns.map(visible).filter((fields) => fields.length);
const stacked = (section) => columnsOf(section).flat();
const shown = (section) => isVisible(section.depends_on, props.record) && stacked(section).length > 0;
// The form grid has two columns where there is room (a wide drawer, a page) and one in a narrow drawer or on a phone.
// A section with columns keeps them (each a stack); the fields of a one-column section flow two by two, and the
// fields that need the whole width (a table, long text, a picture) take it.
const WIDE = new Set(["Table", "Text Editor", "Small Text", "Text", "Long Text", "Attach Image", "Code", "HTML Editor", "Markdown Editor", "JSON"]);
const wide = (field) => WIDE.has(field.fieldtype);
const fieldProps = (field) => ({
  field, modelValue: props.record[field.fieldname], readOnly: locked(field), error: props.errors[field.fieldname] || "",
  linkFilters: props.linkFilters(field), doctype: props.meta.doctype, docname: props.record.name || "",
});
</script>

<template>
  <form class="space-y-6" novalidate @submit.prevent>
    <section v-for="(section, index) in meta.layout.filter(shown)" :key="index">
      <h3 v-if="section.title" class="mb-3 border-b border-line pb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">
        {{ section.title }}
      </h3>
      <div class="form-grid">
        <template v-if="columnsOf(section).length > 1">
          <div v-for="(fields, column) in columnsOf(section)" :key="column" class="min-w-0 space-y-4">
            <FieldInput v-for="field in fields" :key="field.fieldname" v-bind="fieldProps(field)"
                        @update:model-value="record[field.fieldname] = $event" />
          </div>
        </template>
        <template v-else>
          <FieldInput v-for="field in stacked(section)" :key="field.fieldname" v-bind="fieldProps(field)" class="min-w-0"
                      :class="{ 'form-wide': wide(field) }" @update:model-value="record[field.fieldname] = $event" />
        </template>
      </div>
    </section>
  </form>
</template>
