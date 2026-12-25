<script setup>
import { computed, inject, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import DataTable from "@pm/components/DataTable.vue";
import Drawer from "@pm/components/Drawer.vue";
import EmptyState from "@pm/components/EmptyState.vue";
import Icon from "@pm/components/Icon.vue";
import { confirmAction } from "@pm/lib/confirm.js";
import LoadingState from "@pm/components/LoadingState.vue";
import { formatDate } from "@pm/lib/format.js";
import { network, onSent, queueItem } from "@pm/lib/sync.js";
import { toast } from "@pm/lib/toast.js";
import { clashText, construction, moneyText, qtyText, site, today } from "./construction.js";

// Máy: the machines at the project, their shifts on work items (written on site, queued without a connection), fuel
// against the norm; the planner brings machines in and sends them back, and books machines ahead (đặt máy): another
// project's booking of the same days is a conflict, shown here and on the workload page.
const { name: project } = inject("project");
const data = ref(null);
const works = ref([]);
const error = ref("");
const busy = ref(false);
const shift = reactive({ open: false, machine: "", task: "", shift_date: today(), shifts: "1", hours: "", fuel: "", operator: "", note: "" });
const move = reactive({ open: false, machine: "", note: "" });
const booking = reactive({ open: false, machine: "", task: "", from_date: today(), to_date: today(), note: "" });

const can = computed(() => data.value?.can || {});
const BOOKING_COLUMNS = [
  { key: "from_date", label: "Thời gian", type: "date", format: (value, row) => `${formatDate(row.from_date)} – ${formatDate(row.to_date)}` },
  { key: "machine_name", label: "Máy", minWidth: "12rem" },
];
const SHIFT_COLUMNS = computed(() => [
  { key: "shift_date", label: "Ngày", type: "date" },
  { key: "machine_name", label: "Máy", minWidth: "10rem" },
  { key: "shifts", label: "Ca", type: "number", format: (value) => qtyText(value) },
  { key: "fuel", label: "Nhiên liệu", type: "number", format: (value) => (value ? qtyText(value, "lít") : "") },
  { key: "task_label", label: "Công tác", format: (value) => value || "Không gắn công tác" },
  { key: "operator", label: "Người vận hành" },
  ...(can.value.finance ? [{ key: "amount", label: "Chi phí", type: "money", format: (value) => moneyText(value, { short: true }) }] : []),
]);
const queued = computed(() => network.items.filter((item) => item.kind === "machine-shift" && item.payload.project === project.value));

async function load() {
  error.value = "";
  try {
    data.value = await site.machines(project.value);
    if (!works.value.length) works.value = await construction.diaryWorks(project.value).catch(() => []);
  } catch (e) {
    error.value = e.message;
  }
}

function openShift(machine = "") {
  Object.assign(shift, { open: true, machine: machine || data.value?.machines[0]?.name || "", task: "", shift_date: today(),
    shifts: "1", hours: "", fuel: "", operator: "", note: "" });
}

async function saveShift() {
  const shifts = Number(String(shift.shifts).replace(",", "."));
  if (!shift.machine) return toast("Chọn máy", "error");
  if (!(shifts > 0 && shifts <= 3)) return toast("Số ca từ 0 đến 3", "error");
  const payload = { project: project.value, machine: shift.machine, task: shift.task || null, shift_date: shift.shift_date, shifts,
    hours: Number(String(shift.hours).replace(",", ".")) || null, fuel: Number(String(shift.fuel).replace(",", ".")) || null,
    operator: shift.operator, note: shift.note };
  const name = data.value.machines.find((m) => m.name === shift.machine)?.machine_name || shift.machine;
  await queueItem("machine-shift", payload, { label: `Ca máy ${name}`, reference: { doctype: "Project", name: project.value, link: `/du-an/${project.value}/may` } });
  if (!network.online) toast("Chưa có mạng: ca máy được giữ lại, sẽ tự gửi khi có mạng", "warning", 7000);
  shift.open = false;
}

async function bring() {
  if (!move.machine) return toast("Chọn máy", "error");
  busy.value = true;
  try {
    await site.moveMachine(move.machine, project.value, today(), move.note);
    toast("Đã đưa máy vào dự án");
    move.open = false;
    await load();
  } catch (e) {
    toast(e.message, "error", 8000);
  } finally {
    busy.value = false;
  }
}

async function release(machine) {
  try {
    await site.moveMachine(machine.name, null, today(), "Trả về công ty");
    toast(`Đã trả ${machine.machine_name} về công ty`);
    await load();
  } catch (e) {
    toast(e.message, "error", 8000);
  }
}

async function book() {
  if (!booking.machine) return toast("Chọn máy", "error");
  if (booking.to_date < booking.from_date) return toast("Ngày kết thúc phải sau ngày bắt đầu", "error");
  busy.value = true;
  try {
    const result = await site.book({ project: project.value, machine: booking.machine, task: booking.task || null,
      from_date: booking.from_date, to_date: booking.to_date, note: booking.note });
    if (result.clashes.length) toast(`Đã đặt máy, nhưng trùng lịch với ${clashText(result.clashes)}`, "warning", 9000);
    else toast("Đã đặt máy");
    booking.open = false;
    await load();
  } catch (e) {
    toast(e.message, "error", 8000);
  } finally {
    busy.value = false;
  }
}

async function cancelBooking(row) {
  if (!(await confirmAction({ title: "Hủy đặt máy", message: `Hủy lượt đặt ${row.machine_name} từ ${formatDate(row.from_date)} đến ${formatDate(row.to_date)}?`, confirmText: "Hủy lượt đặt", danger: true }))) return;
  try {
    await site.cancelBooking(row.name);
    toast("Đã hủy lượt đặt máy");
    await load();
  } catch (e) {
    toast(e.message, "error");
  }
}

async function removeShift(row) {
  if (!(await confirmAction({ title: "Xóa ca máy", message: `Xóa ca ${row.machine_name} ngày ${formatDate(row.shift_date)}? Chi phí máy của dự án sẽ giảm theo.`, confirmText: "Xóa", danger: true }))) return;
  try {
    await site.deleteShift(row.name);
    toast("Đã xóa ca máy");
    await load();
  } catch (e) {
    toast(e.message, "error");
  }
}

const stopSent = onSent((item) => {
  if (item.kind !== "machine-shift" || item.payload.project !== project.value) return;
  toast(`Đã ghi ${item.label.toLowerCase()}`);
  load();
});
onBeforeUnmount(stopSent);
onMounted(load);
</script>

<template>
  <p v-if="error" class="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{{ error }}</p>
  <div v-else-if="data" class="space-y-4" data-machines>
    <section class="card p-4" aria-labelledby="machines-title">
      <div class="flex flex-wrap items-center gap-2">
        <h2 id="machines-title" class="m-0 min-w-40 flex-1 text-sm font-semibold">Máy đang ở dự án</h2>
        <button v-if="can.record && data.machines.length" class="btn btn-primary" type="button" @click="openShift()"><Icon name="clock" :size="16" /> Ghi ca máy</button>
        <button v-if="can.move" class="btn" type="button" @click="Object.assign(move, { open: true, machine: '', note: '' })"><Icon name="truck" :size="16" /> Đưa máy vào</button>
      </div>
      <p v-for="item in queued" :key="item.id" class="m-0 mt-2 rounded-md border border-dashed border-warning bg-warning-soft p-2 text-sm">
        {{ item.state === "failed" ? `Không gửi được: ${item.error}` : network.online ? "Đang gửi ca máy…" : "Ca máy đang chờ có mạng để gửi" }}
      </p>
      <EmptyState v-if="!data.machines.length" compact icon="truck" title="Chưa có máy nào ở dự án" text="Máy của công ty được đưa vào dự án trước khi ghi ca." />
      <ul class="m-0 mt-2 grid list-none gap-2 p-0 sm:grid-cols-2">
        <li v-for="machine in data.machines" :key="machine.name" class="rounded-lg border border-line p-3 text-sm" data-machine>
          <div class="flex items-start justify-between gap-2">
            <div><strong>{{ machine.machine_name }}</strong>
              <span class="block text-xs text-ink-muted">{{ machine.machine_type || machine.name }} · {{ machine.ownership }} · từ {{ formatDate(machine.since) }}</span></div>
            <span class="badge badge-info">{{ machine.status }}</span>
          </div>
          <p class="m-0 mt-2">{{ qtyText(machine.shifts_total) }} ca · nhiên liệu {{ qtyText(machine.fuel_total, "lít") }}
            <span v-if="machine.fuel_norm" :class="machine.fuel_total > machine.fuel_expected * 1.05 ? 'font-semibold text-danger' : 'text-ink-muted'">
              (định mức {{ qtyText(machine.fuel_expected, "lít") }})</span></p>
          <p v-if="can.finance" class="m-0 text-xs text-ink-muted">Chi phí {{ moneyText(machine.amount_total) }} · {{ moneyText(machine.shift_rate) }}/ca</p>
          <p v-if="machine.next_maintenance" class="m-0 text-xs" :class="machine.next_maintenance <= today() ? 'text-danger' : 'text-ink-muted'">Bảo dưỡng tiếp theo {{ formatDate(machine.next_maintenance) }}</p>
          <div class="mt-2 flex gap-2">
            <button v-if="can.record" class="btn" type="button" @click="openShift(machine.name)">Ghi ca</button>
            <button v-if="can.move" class="btn btn-ghost" type="button" @click="release(machine)">Trả về công ty</button>
          </div>
        </li>
      </ul>
    </section>

    <section v-if="can.book || data.bookings?.length" class="card p-4" aria-labelledby="bookings-title" data-bookings>
      <div class="flex flex-wrap items-center gap-2">
        <h2 id="bookings-title" class="m-0 min-w-40 flex-1 text-sm font-semibold">Lịch đặt máy</h2>
        <button v-if="can.book" class="btn" type="button" @click="Object.assign(booking, { open: true, machine: '', task: '', from_date: today(), to_date: today(), note: '' })"><Icon name="calendar-clock" :size="16" /> Đặt máy</button>
      </div>
      <EmptyState v-if="!data.bookings?.length" compact icon="calendar-clock" title="Chưa đặt máy nào" />
      <div v-else class="mt-2 overflow-hidden rounded-md border border-line">
        <DataTable :columns="BOOKING_COLUMNS" :rows="data.bookings" label="Lịch đặt máy" :scroll="false" compact
                   :row-attrs="() => ({ 'data-booking': '' })" empty-title="Chưa đặt máy nào.">
          <template #cell-machine_name="{ row }">
            {{ row.machine_name }}<template v-if="row.note"> · <span class="font-normal">{{ row.note }}</span></template>
            <span v-if="row.clashes.length" class="block text-xs font-semibold text-danger" data-booking-clash>Trùng lịch: {{ clashText(row.clashes) }}</span>
          </template>
          <template v-if="can.book" #actions="{ row }">
            <button class="btn btn-ghost btn-icon btn-sm" type="button" :aria-label="`Hủy đặt ${row.machine_name}`" @click="cancelBooking(row)"><Icon name="x" :size="14" /></button>
          </template>
        </DataTable>
      </div>
    </section>

    <section class="card p-4" aria-labelledby="shifts-title">
      <h2 id="shifts-title" class="m-0 text-sm font-semibold">Ca máy gần đây</h2>
      <EmptyState v-if="!data.shifts.length" compact icon="truck" title="Chưa ghi ca máy nào" />
      <div v-else class="mt-2 overflow-hidden rounded-md border border-line">
        <DataTable :columns="SHIFT_COLUMNS" :rows="data.shifts" label="Ca máy gần đây" storage-key="ca-may" :scroll="false" compact
                   :row-attrs="() => ({ 'data-shift': '' })" empty-title="Chưa ghi ca máy nào.">
          <template v-if="can.record" #actions="{ row }">
            <button class="btn btn-ghost btn-icon btn-sm" type="button" :aria-label="`Xóa ca máy ${row.machine_name} ngày ${formatDate(row.shift_date)}`" @click="removeShift(row)"><Icon name="trash-2" :size="14" /></button>
          </template>
        </DataTable>
      </div>
    </section>
  </div>
  <LoadingState v-else variant="cards" />

  <Drawer :open="shift.open" title="Ghi ca máy" size="sm" @close="shift.open = false">
    <form id="shift-form" class="space-y-3" @submit.prevent="saveShift">
      <div><label class="label" for="shift-machine">Máy</label>
        <select id="shift-machine" v-model="shift.machine" class="input">
          <option v-for="machine in data?.machines || []" :key="machine.name" :value="machine.name">{{ machine.machine_name }}</option>
        </select></div>
      <div><label class="label" for="shift-task">Công tác</label>
        <select id="shift-task" v-model="shift.task" class="input">
          <option value="">Không gắn công tác</option>
          <option v-for="work in works" :key="work.name" :value="work.name">{{ work.pm_wbs_code }} {{ work.subject }}</option>
        </select></div>
      <div class="grid grid-cols-2 gap-2">
        <div><label class="label" for="shift-date">Ngày</label><input id="shift-date" v-model="shift.shift_date" class="input" type="date" :max="today()" /></div>
        <div><label class="label" for="shift-shifts">Số ca</label><input id="shift-shifts" v-model="shift.shifts" class="input" inputmode="decimal" /></div>
        <div><label class="label" for="shift-hours">Số giờ</label><input id="shift-hours" v-model="shift.hours" class="input" inputmode="decimal" /></div>
        <div><label class="label" for="shift-fuel">Nhiên liệu (lít)</label><input id="shift-fuel" v-model="shift.fuel" class="input" inputmode="decimal" /></div>
      </div>
      <div><label class="label" for="shift-operator">Người vận hành</label><input id="shift-operator" v-model="shift.operator" class="input" /></div>
      <div><label class="label" for="shift-note">Ghi chú</label><textarea id="shift-note" v-model="shift.note" class="input" rows="2"></textarea></div>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="shift.open = false">Hủy</button>
      <button class="btn btn-primary" type="submit" form="shift-form">Ghi ca máy</button>
    </template>
  </Drawer>

  <Drawer :open="move.open" title="Đưa máy vào dự án" size="sm" @close="move.open = false">
    <form id="move-form" class="space-y-3" @submit.prevent="bring">
      <div><label class="label" for="move-machine">Máy đang rảnh</label>
        <select id="move-machine" v-model="move.machine" class="input">
          <option value="">Chọn máy</option>
          <option v-for="machine in data?.free || []" :key="machine.name" :value="machine.name">{{ machine.machine_name }} ({{ machine.ownership }})</option>
        </select>
        <p v-if="!(data?.free || []).length" class="mt-1 text-xs text-ink-muted">Không có máy rảnh: máy đang ở dự án khác phải trả về công ty trước.</p></div>
      <div><label class="label" for="move-note">Ghi chú</label><textarea id="move-note" v-model="move.note" class="input" rows="2"></textarea></div>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="move.open = false">Hủy</button>
      <button class="btn btn-primary" type="submit" form="move-form" :disabled="busy">Đưa vào</button>
    </template>
  </Drawer>

  <Drawer :open="booking.open" title="Đặt máy cho dự án" size="sm" @close="booking.open = false">
    <form id="booking-form" class="space-y-3" @submit.prevent="book">
      <div><label class="label" for="booking-machine">Máy</label>
        <select id="booking-machine" v-model="booking.machine" class="input">
          <option value="">Chọn máy</option>
          <option v-for="machine in data?.bookable || []" :key="machine.name" :value="machine.name">{{ machine.machine_name }}{{ machine.machine_type ? ` (${machine.machine_type})` : "" }}</option>
        </select></div>
      <div><label class="label" for="booking-task">Công tác</label>
        <select id="booking-task" v-model="booking.task" class="input">
          <option value="">Không gắn công tác</option>
          <option v-for="work in works" :key="work.name" :value="work.name">{{ work.pm_wbs_code }} {{ work.subject }}</option>
        </select></div>
      <div class="grid grid-cols-2 gap-2">
        <div><label class="label" for="booking-from">Từ ngày</label><input id="booking-from" v-model="booking.from_date" class="input" type="date" required /></div>
        <div><label class="label" for="booking-to">Đến ngày</label><input id="booking-to" v-model="booking.to_date" class="input" type="date" :min="booking.from_date" required /></div>
      </div>
      <div><label class="label" for="booking-note">Ghi chú</label><textarea id="booking-note" v-model="booking.note" class="input" rows="2"></textarea></div>
      <p class="m-0 text-xs text-ink-muted">Dự án khác đã đặt cùng máy trùng ngày: vẫn đặt được, nhưng sẽ hiện là xung đột ở trang Khối lượng công việc.</p>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="booking.open = false">Hủy</button>
      <button class="btn btn-primary" type="submit" form="booking-form" :disabled="busy">Đặt máy</button>
    </template>
  </Drawer>
</template>
