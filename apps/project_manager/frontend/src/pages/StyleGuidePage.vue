<script setup>
import EmptyState from "../components/EmptyState.vue";
import HealthBadge from "../components/HealthBadge.vue";
import Icon from "../components/Icon.vue";
import PageHeader from "../components/PageHeader.vue";
import ProgressBar from "../components/ProgressBar.vue";
import SCurve from "../components/SCurve.vue";
import StatusBadge from "../components/StatusBadge.vue";
import { density, theme, toggleDensity, toggleTheme } from "../lib/prefs.js";
import { vScrollRegion } from "../lib/scrollRegion.js";

// /pm/_mau-giao-dien: every building block of the design system on one page, for administrators only (not in the
// sidebar). Used to check a theme, a density or a company's colour at a glance and to take comparison screenshots.
const swatches = [
  ["primary", "Thương hiệu"], ["primary-soft", "Thương hiệu nhạt"], ["accent", "Điểm nhấn"],
  ["success", "Đạt"], ["warning", "Chú ý"], ["danger", "Lỗi, trễ"], ["info", "Thông tin"],
  ["ink", "Chữ"], ["muted", "Chữ phụ"], ["border", "Viền"], ["surface-muted", "Nền phụ"], ["background", "Nền trang"],
];
const rows = [
  { code: "DA-001", name: "Nhà xưởng Tân Uyên", status: "Đang thực hiện", health: "Đỏ", progress: 33, planned: 38, budget: 1955500000 },
  { code: "DA-002", name: "Nhà phố Quận 7", status: "Chờ duyệt", health: "Vàng", progress: 61, planned: 58, budget: 845000000 },
  { code: "DA-003", name: "Kho vật tư Bình Dương", status: "Hoàn thành", health: "Xanh", progress: 100, planned: 100, budget: 12400000000 },
];
const money = (value) => new Intl.NumberFormat("vi-VN").format(value);
// 12 weeks of a sample project: the plan as an S, the work done a little behind and stopping at week 9
const curve = Array.from({ length: 12 }, (_, week) => {
  const planned = Math.round(100 / (1 + Math.exp(-(week - 5.5) / 1.6)));
  return { snapshot_date: new Date(Date.UTC(2026, 9, 5 + week * 7)).toISOString().slice(0, 10), planned_progress: planned,
           progress: week <= 8 ? Math.max(0, planned - Math.round(week * 1.4)) : null };
});
const chartSwatches = [["chart-actual", "Đã làm"], ["chart-plan", "Kế hoạch"], ["chart-critical", "Đường găng"], ["chart-forecast", "Dự báo trễ"], ["chart-today", "Hôm nay"]];
</script>

<template>
  <PageHeader title="Mẫu giao diện" subtitle="Các thành phần dùng chung, theo giao diện và mật độ đang chọn.">
      <button class="btn" type="button" @click="toggleTheme"><Icon :name="theme === 'dark' ? 'sun' : 'moon'" :size="16" /> {{ theme === "dark" ? "Giao diện sáng" : "Giao diện tối" }}</button>
      <button class="btn" type="button" @click="toggleDensity"><Icon name="sliders" :size="16" /> {{ density === "compact" ? "Hiển thị thoáng" : "Hiển thị gọn" }}</button>
  </PageHeader>

  <div class="grid grid-cols-1 gap-5">
    <section class="card card-body" aria-labelledby="sg-colours">
      <h2 id="sg-colours" class="section-title mb-3">Màu</h2>
      <ul class="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-4 lg:grid-cols-6">
        <li v-for="[name, label] in swatches" :key="name" class="flex items-center gap-2">
          <span class="h-9 w-9 shrink-0 rounded-md border border-line" :style="{ background: `var(--pm-${name})` }"></span>
          <span class="min-w-0 text-xs"><span class="block font-medium">{{ label }}</span><code class="text-ink-muted">{{ name }}</code></span>
        </li>
      </ul>
    </section>

    <section class="card card-body" aria-labelledby="sg-type">
      <h2 id="sg-type" class="section-title mb-3">Chữ</h2>
      <p class="m-0 text-2xl font-semibold">Tiêu đề trang 24 — Quản lý dự án</p>
      <p class="m-0 text-xl font-semibold">Tiêu đề mục 20 — Tiến độ thi công</p>
      <p class="m-0 text-base">Nội dung 16 — Biên bản nghiệm thu công việc xây dựng</p>
      <p class="m-0 text-sm">Nội dung 14 — Đổ bê tông móng đá 1x2, mác 250; ghi chú ngày 12/11/2026.</p>
      <p class="m-0 text-xs text-ink-muted">Chú thích 12 — Cập nhật lúc 17:14 bởi Trần Quản Lý</p>
      <p class="m-0 mt-2 text-sm" style="font-variant-numeric: tabular-nums">Số cùng độ rộng: 1.955.500.000 · 845.000.000 · 12.400.000.000</p>
    </section>

    <section class="card card-body" aria-labelledby="sg-buttons">
      <h2 id="sg-buttons" class="section-title mb-3">Nút</h2>
      <div class="flex flex-wrap items-center gap-2">
        <button class="btn btn-primary" type="button"><Icon name="plus" :size="16" /> Tạo mới</button>
        <button class="btn" type="button">Mặc định</button>
        <button class="btn btn-soft" type="button">Nhẹ</button>
        <button class="btn btn-ghost" type="button">Không viền</button>
        <button class="btn btn-danger" type="button"><Icon name="trash-2" :size="16" /> Xóa</button>
        <button class="btn btn-primary" type="button" disabled>Đang khóa</button>
        <button class="btn btn-icon" type="button" aria-label="Tải lại"><Icon name="refresh-cw" :size="16" /></button>
      </div>
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <button class="btn btn-primary btn-sm" type="button">Nhỏ, chính</button>
        <button class="btn btn-sm" type="button">Nhỏ</button>
        <button class="btn btn-soft btn-sm" type="button">Nhỏ, nhẹ</button>
        <button class="btn btn-sm btn-icon" type="button" aria-label="Sửa"><Icon name="pencil" :size="14" /></button>
      </div>
    </section>

    <section class="card card-body" aria-labelledby="sg-inputs">
      <h2 id="sg-inputs" class="section-title mb-3">Ô nhập</h2>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label class="block"><span class="label">Tên dự án *</span><input class="input" placeholder="Ví dụ: Nhà xưởng Tân Uyên" /></label>
        <label class="block"><span class="label">Trạng thái</span><select class="input"><option>Đang thực hiện</option><option>Tạm dừng</option></select></label>
        <label class="block"><span class="label">Sai</span><input class="input is-invalid" value="abc" aria-invalid="true" /><span class="mt-1 block text-xs text-danger">Phải là một số.</span></label>
        <label class="block"><span class="label">Chỉ đọc</span><input class="input" value="DA-001" readonly /></label>
      </div>
    </section>

    <section class="card card-body" aria-labelledby="sg-badges">
      <h2 id="sg-badges" class="section-title mb-3">Nhãn trạng thái</h2>
      <div class="flex flex-wrap items-center gap-2">
        <span class="badge badge-success">Đã duyệt</span>
        <span class="badge badge-warning">Chờ nộp lưu</span>
        <span class="badge badge-danger">Quá hạn</span>
        <span class="badge badge-info">Đang làm</span>
        <span class="badge badge-muted">Nháp</span>
        <StatusBadge value="Chờ duyệt" />
        <HealthBadge level="Đỏ" />
        <HealthBadge level="Vàng" />
        <HealthBadge level="Xanh" />
      </div>
    </section>

    <section aria-labelledby="sg-kpi">
      <h2 id="sg-kpi" class="section-title mb-3">Thẻ số liệu</h2>
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div class="kpi"><p class="kpi-label">Việc quá hạn</p><p class="kpi-value text-danger">3</p><p class="kpi-note">trong 12 việc của bạn</p></div>
        <div class="kpi"><p class="kpi-label">Chờ tôi duyệt</p><p class="kpi-value">5</p><p class="kpi-note">2 phát sinh, 3 biểu mẫu</p></div>
        <div class="kpi"><p class="kpi-label">Ngân sách (BAC)</p><p class="kpi-value">1,96 tỷ</p><p class="kpi-note">đã dùng 34,8%</p></div>
        <div class="kpi"><p class="kpi-label">SPI</p><p class="kpi-value text-warning">0,89</p><p class="kpi-note">chậm hơn kế hoạch</p></div>
      </div>
    </section>

    <section class="card" aria-labelledby="sg-table">
      <h2 id="sg-table" class="section-title card-body pb-0">Bảng</h2>
      <div v-scroll-region class="table-wrap mt-3">
        <table class="data-table">
          <thead><tr><th>Mã</th><th>Dự án</th><th>Trạng thái</th><th>Sức khỏe</th><th>Tiến độ</th><th class="num">Ngân sách</th></tr></thead>
          <tbody>
            <tr v-for="row in rows" :key="row.code" class="is-clickable">
              <td class="font-medium">{{ row.code }}</td>
              <td>{{ row.name }}</td>
              <td><StatusBadge :value="row.status" /></td>
              <td><HealthBadge :level="row.health" short /></td>
              <td class="min-w-[140px]"><ProgressBar :value="row.progress" :planned="row.planned" /></td>
              <td class="num">{{ money(row.budget) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="card card-body" aria-labelledby="sg-charts">
      <h2 id="sg-charts" class="section-title mb-3">Biểu đồ</h2>
      <ul class="m-0 mb-3 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-ink-muted" data-chart-swatches>
        <li v-for="[token, label] in chartSwatches" :key="token" class="flex items-center gap-1.5">
          <span class="inline-block h-2 w-5 rounded-sm" :style="{ background: `var(--pm-${token})` }"></span> {{ label }}
        </li>
      </ul>
      <SCurve :points="curve" />
    </section>

    <section class="card" aria-label="Trạng thái trống">
      <EmptyState icon="inbox" title="Chưa có mục nào" text="Khi có việc chờ bạn duyệt, việc đó sẽ hiện ở đây." />
    </section>
  </div>
</template>
