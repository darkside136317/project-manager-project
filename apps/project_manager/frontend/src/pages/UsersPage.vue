<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import ConfirmDialog from "../components/ConfirmDialog.vue";
import DataTable from "../components/DataTable.vue";
import Drawer from "../components/Drawer.vue";
import Icon from "../components/Icon.vue";
import ListToolbar from "../components/ListToolbar.vue";
import OneTimeLinkDialog from "../components/OneTimeLinkDialog.vue";
import PageHeader from "../components/PageHeader.vue";
import PaginationBar from "../components/PaginationBar.vue";
import ProjectPicker from "../components/ProjectPicker.vue";
import { api } from "../lib/api.js";
import {
  READ_ALL, READ_CHOSEN, READ_MEMBER, WRITE_CHOSEN, WRITE_MEMBER, WRITE_SAME,
  absoluteLink, blankUser, canEditUser, changedValues, sortRoles, toggleValue, userProblem, userToForm,
} from "../lib/admin.js";
import { boot } from "../lib/boot.js";
import { formatDateTime } from "../lib/format.js";
import { toast } from "../lib/toast.js";

// User accounts: search and filter, create, edit permission groups, staff groups and project scope, lock,
// hand over a set-password link, delete.
const COLUMNS = [
  { key: "full_name", label: "Họ và tên", minWidth: "14rem" },
  { key: "roles", label: "Vai trò" },
  { key: "groups", label: "Nhóm", value: (user) => (user.groups || []).join(", ") },
  { key: "enabled", label: "Tình trạng", type: "status", value: (user) => (user.enabled ? "Hoạt động" : "Đã khóa") },
  { key: "last_login", label: "Đăng nhập gần nhất", type: "datetime", format: (value) => formatDateTime(value) || "Chưa đăng nhập" },
];
const roles = ref([]);
const groups = ref([]);
const list = ref({ data: [], total: 0, page: 1, page_size: 20 });
const route = useRoute();
const filters = ref({ search: "", role: String(route.query.role || ""), group: "", enabled: "" });
const loading = ref(false);
const error = ref("");

const drawer = ref(false);
const editing = ref(null); // the user being edited, null when creating
const form = ref(blankUser());
const saving = ref(false);
const formError = ref("");
const confirm = ref("");
const link = ref({ open: false, url: "", user: "" });

const roleLabel = (role) => roles.value.find((r) => r.role === role)?.label || role;
const creating = computed(() => !editing.value);
const locked = computed(() => !creating.value && !canEditUser(editing.value, boot.user));
const problem = computed(() => userProblem(form.value, creating.value));
const isAdminForm = computed(() => form.value.roles.some((r) => roles.value.find((x) => x.role === r)?.is_admin));
const scopeEditable = computed(() => !locked.value && !isAdminForm.value && !(editing.value && editing.value.is_me));
const effective = computed(() => editing.value?.access?.effective || null);
const projectNames = (rows) => (rows === null ? "mọi dự án" : rows.map((r) => r.project_name || r.project).join(", ") || "không dự án nào");
const dirty = computed(() => (creating.value ? true : Object.keys(changedValues(userToForm(editing.value), form.value)).length > 0));

let ticket = 0;
async function load(page = 1) {
  const mine = ++ticket; // an answer to a filter the user has since changed must not replace the list
  loading.value = true;
  try {
    const f = filters.value;
    const answer = await api.users.list({ search: f.search || undefined, role: f.role || undefined, group: f.group || undefined, enabled: f.enabled === "" ? undefined : f.enabled, page });
    if (mine !== ticket) return;
    list.value = answer;
    error.value = "";
  } catch (e) {
    if (mine === ticket) error.value = e.message;
  } finally {
    if (mine === ticket) loading.value = false;
  }
}
function onSearch(value) {
  filters.value.search = value;
  load(1);
}
watch(() => [filters.value.role, filters.value.group, filters.value.enabled], () => load(1));

onMounted(async () => {
  try {
    [roles.value, groups.value] = await Promise.all([
      api.users.roles(), api.list("PM Group", { page_size: 100 }).then((r) => r.data).catch(() => []),
    ]);
  } catch (e) {
    error.value = e.message;
  }
  load(1);
});

function openNew() {
  editing.value = null;
  form.value = blankUser();
  formError.value = "";
  drawer.value = true;
}
async function openUser(user) {
  editing.value = user;
  form.value = userToForm(user);
  formError.value = "";
  drawer.value = true;
  try { // the list does not carry the scope: read the whole account
    const full = await api.users.get(user.name);
    if (editing.value?.name === user.name) {
      editing.value = full;
      form.value = userToForm(full);
    }
  } catch (e) {
    formError.value = e.message;
  }
}
async function save() {
  if (problem.value) {
    formError.value = problem.value;
    return;
  }
  saving.value = true;
  formError.value = "";
  try {
    if (creating.value) {
      const out = await api.users.save({ ...form.value });
      toast("Đã tạo tài khoản");
      drawer.value = false;
      link.value = { open: true, url: absoluteLink(out.set_password_path), user: out.name };
    } else {
      editing.value = await api.users.save(changedValues(userToForm(editing.value), form.value), editing.value.name);
      form.value = userToForm(editing.value);
      toast("Đã lưu thay đổi");
    }
    await load(list.value.page);
  } catch (e) {
    formError.value = e.message;
  } finally {
    saving.value = false;
  }
}
async function toggleEnabled() {
  try {
    editing.value = await api.users.setEnabled(editing.value.name, !editing.value.enabled);
    form.value = userToForm(editing.value);
    toast(editing.value.enabled ? "Đã mở khóa tài khoản" : "Đã khóa tài khoản");
    await load(list.value.page);
  } catch (e) {
    formError.value = e.message;
  }
}
async function issueLink() {
  try {
    const out = await api.users.link(editing.value.name);
    link.value = { open: true, url: absoluteLink(out.set_password_path), user: out.user };
  } catch (e) {
    formError.value = e.message;
  }
}
async function remove() {
  try {
    await api.users.remove(editing.value.name);
    confirm.value = "";
    drawer.value = false;
    toast("Đã xóa tài khoản");
    await load(1);
  } catch (e) {
    formError.value = e.message;
    confirm.value = "";
  }
}
</script>

<template>
  <PageHeader title="Người dùng" subtitle="Tài khoản nhân viên: thêm, sửa, khóa, cấp nhóm quyền, nhóm nhân viên và phạm vi dự án. Vai trò trong từng dự án được giao ở trang dự án.">
    <RouterLink class="btn" to="/quan-tri/nhom-nhan-vien"><Icon name="users" :size="16" /> Nhóm nhân viên</RouterLink>
    <RouterLink class="btn" to="/quan-tri/phan-quyen"><Icon name="shield-check" :size="16" /> Phân quyền</RouterLink>
    <button class="btn btn-primary" type="button" @click="openNew"><Icon name="user-plus" :size="16" /> Thêm người dùng</button>
  </PageHeader>

  <ListToolbar :search="filters.search" placeholder="Tìm theo tên, email, điện thoại…" search-label="Tìm người dùng" reload
               :loading="loading" @update:search="onSearch" @reload="load(list.page)">
    <select v-model="filters.role" class="input w-auto" aria-label="Lọc theo vai trò"><option value="">Mọi vai trò</option><option v-for="r in roles" :key="r.role" :value="r.role">{{ r.label }}</option></select>
    <select v-model="filters.group" class="input w-auto" aria-label="Lọc theo nhóm"><option value="">Mọi nhóm</option><option v-for="g in groups" :key="g.name" :value="g.name">{{ g.group_name || g.name }}</option></select>
    <select v-model="filters.enabled" class="input w-auto" aria-label="Lọc theo tình trạng"><option value="">Mọi tình trạng</option><option value="1">Đang hoạt động</option><option value="0">Đã khóa</option></select>
  </ListToolbar>

  <section class="card overflow-hidden">
    <DataTable :columns="COLUMNS" :rows="list.data" :loading="loading" :error="error" label="Danh sách người dùng" storage-key="nguoi-dung"
               clickable :row-label="(user) => user.full_name" empty-icon="users" empty-title="Không có người dùng nào"
               empty-text="Thử bớt điều kiện lọc hoặc thêm người dùng mới." @open="openUser">
      <template #cell-full_name="{ row }">
        <span class="block font-medium">{{ row.full_name }}<span v-if="row.is_me" class="badge badge-info ml-2">Bạn</span></span>
        <span class="block text-xs font-normal text-ink-muted">{{ row.name }}</span>
      </template>
      <template #cell-roles="{ row }">
        <span class="flex flex-wrap gap-1">
          <span v-for="r in sortRoles(row.roles)" :key="r" class="badge badge-muted">{{ roleLabel(r) }}</span>
          <span v-if="row.protected" class="badge badge-warning" title="Có quyền quản trị toàn hệ thống">Quản trị hệ thống</span>
          <span v-if="row.scoped" class="badge badge-info" title="Được xem hoặc sửa thêm dự án ngoài các dự án mình tham gia">Phạm vi riêng</span>
        </span>
      </template>
    </DataTable>
    <PaginationBar v-if="list.total" :page="list.page" :page-size="list.page_size" :total="list.total" @change="load" />
  </section>

  <Drawer :open="drawer" :title="creating ? 'Thêm người dùng' : editing?.full_name || ''" size="md" @close="drawer = false">
    <form class="space-y-5" @submit.prevent="save">
      <p v-if="formError" class="whitespace-pre-line rounded-md bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{{ formError }}</p>
      <p v-if="locked" class="m-0 rounded-md bg-warning-soft px-3 py-2 text-sm text-warning" role="status">Tài khoản này có quyền quản trị toàn hệ thống: chỉ System Manager mới thay đổi được.</p>
      <div class="grid gap-4 sm:grid-cols-2">
        <label class="block text-sm sm:col-span-2"><span class="label">Email đăng nhập<span v-if="creating" class="text-danger"> *</span></span>
          <input v-model="form.email" class="input" type="email" :disabled="!creating" autocomplete="off" /></label>
        <label class="block text-sm"><span class="label">Tên<span class="text-danger"> *</span></span><input v-model="form.first_name" class="input" type="text" :disabled="locked" /></label>
        <label class="block text-sm"><span class="label">Họ</span><input v-model="form.last_name" class="input" type="text" :disabled="locked" /></label>
        <label class="block text-sm sm:col-span-2"><span class="label">Điện thoại</span><input v-model="form.phone" class="input" type="tel" :disabled="locked" /></label>
      </div>

      <fieldset class="space-y-2" :disabled="locked">
        <legend class="label">Vai trò</legend>
        <label v-for="r in roles" :key="r.role" class="flex cursor-pointer items-start gap-2 rounded-md border border-line p-3 text-sm" :class="{ 'bg-primary-soft': form.roles.includes(r.role) }">
          <input type="checkbox" class="mt-0.5 h-4 w-4 accent-[var(--pm-primary)]" :checked="form.roles.includes(r.role)" @change="form.roles = toggleValue(form.roles, r.role)" />
          <span><strong>{{ r.label }}</strong> <span class="badge badge-muted ml-1">{{ r.group }}</span><span class="mt-0.5 block text-xs text-ink-muted">{{ r.description }}</span></span>
        </label>
      </fieldset>

      <fieldset v-if="groups.length" class="space-y-2" :disabled="locked">
        <legend class="label">Nhóm</legend>
        <label v-for="g in groups" :key="g.name" class="mr-4 inline-flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" class="h-4 w-4 accent-[var(--pm-primary)]" :checked="form.groups.includes(g.name)" @change="form.groups = toggleValue(form.groups, g.name)" /> {{ g.group_name || g.name }}
        </label>
      </fieldset>

      <fieldset class="space-y-3 rounded-md border border-line p-3" :disabled="!scopeEditable">
        <legend class="label px-1">Phạm vi truy cập</legend>
        <p v-if="isAdminForm" class="m-0 text-sm text-ink-muted">Quản trị viên luôn xem và sửa được mọi dự án.</p>
        <p v-else-if="editing && editing.is_me" class="m-0 text-sm text-ink-muted">Không tự thay đổi phạm vi của chính mình.</p>
        <template v-else>
          <label class="block text-sm"><span class="label">Dự án được xem</span>
            <select v-model="form.access.read_scope" class="input">
              <option>{{ READ_MEMBER }}</option><option>{{ READ_CHOSEN }}</option><option>{{ READ_ALL }}</option>
            </select></label>
          <ProjectPicker v-if="form.access.read_scope === READ_CHOSEN" v-model="form.access.read_projects" label="Các dự án được xem thêm" />
          <label class="block text-sm"><span class="label">Dự án được sửa</span>
            <select v-model="form.access.write_scope" class="input">
              <option>{{ WRITE_MEMBER }}</option><option>{{ WRITE_SAME }}</option><option>{{ WRITE_CHOSEN }}</option>
            </select></label>
          <ProjectPicker v-if="form.access.write_scope === WRITE_CHOSEN" v-model="form.access.write_projects" label="Các dự án được sửa thêm" />
          <p class="m-0 text-xs text-ink-muted">Mỗi người luôn xem các dự án mình tham gia và làm được những gì vai trò trong dự án cho phép. Phạm vi ở đây chỉ cấp thêm (ví dụ cho người kiểm soát xem mọi dự án). Nhóm nhân viên cũng có thể cấp thêm.</p>
        </template>
        <div v-if="effective && !creating" class="rounded-md bg-surface-muted px-3 py-2 text-sm" aria-live="polite">
          <p class="m-0 font-medium">Quyền thực tế (theo dữ liệu đã lưu)</p>
          <p class="m-0">Xem: {{ projectNames(effective.read_projects) }}</p>
          <p class="m-0">Sửa: {{ projectNames(effective.write_projects) }}</p>
          <p class="m-0">Tham gia: {{ effective.memberships.map((m) => `${m.project} (${m.roles.join(", ")})`).join("; ") || "chưa tham gia dự án nào" }}</p>
          <p class="m-0">Chức năng: {{ effective.capabilities.join(", ") || "không có" }}</p>
        </div>
      </fieldset>

      <label v-if="!creating && !locked" class="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <input v-model="form.enabled" type="checkbox" class="h-4 w-4 accent-[var(--pm-primary)]" :true-value="1" :false-value="0" /> Tài khoản đang hoạt động
      </label>
      <p v-if="creating" class="m-0 text-xs text-ink-muted">Sau khi tạo, hệ thống đưa một liên kết dùng một lần để người dùng tự đặt mật khẩu. Liên kết chỉ hiện một lần.</p>
    </form>
    <template #footer>
      <button v-if="!creating && !locked" class="btn mr-auto" type="button" @click="issueLink"><Icon name="key-round" :size="16" /> Cấp liên kết mật khẩu</button>
      <button v-if="!creating && !locked" class="btn" type="button" @click="toggleEnabled"><Icon name="lock-keyhole" :size="16" /> {{ editing.enabled ? "Khóa" : "Mở khóa" }}</button>
      <button v-if="!creating && !locked" class="btn text-danger" type="button" @click="confirm = 'remove'"><Icon name="trash-2" :size="16" /> Xóa</button>
      <button class="btn" type="button" @click="drawer = false">Đóng</button>
      <button v-if="!locked" class="btn btn-primary" type="button" :disabled="saving || !dirty" @click="save"><Icon :name="saving ? 'loader' : 'save'" :size="16" :spin="saving" /> {{ creating ? "Tạo" : "Lưu" }}</button>
    </template>
  </Drawer>

  <ConfirmDialog :open="confirm === 'remove'" danger title="Xóa tài khoản?" confirm-text="Xóa" message="Chỉ xóa được tài khoản chưa có dữ liệu liên quan; nếu đã có, hãy khóa tài khoản thay vì xóa." @confirm="remove" @cancel="confirm = ''" />
  <OneTimeLinkDialog :open="link.open" :url="link.url" :user="link.user" @close="link.open = false" />
</template>
