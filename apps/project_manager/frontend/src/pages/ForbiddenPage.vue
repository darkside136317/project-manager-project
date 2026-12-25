<script setup>
import EmptyState from "../components/EmptyState.vue";
</script>

<template>
  <div role="alert">
    <EmptyState icon="lock-keyhole" :heading="1" title="Bạn không có quyền xem trang này" text="Liên hệ quản trị viên nếu bạn cần quyền truy cập.">
      <RouterLink class="btn btn-primary no-underline" to="/">Về trang Tổng quan</RouterLink>
    </EmptyState>
  </div>
</template>
