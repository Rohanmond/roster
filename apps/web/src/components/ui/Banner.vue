<script setup lang="ts">
withDefaults(defineProps<{ tone?: "error" | "warning" }>(), { tone: "error" });
</script>

<template>
  <!-- role="alert" makes screen readers announce it the moment it appears. -->
  <div
    role="alert"
    class="rounded-md px-3 py-2"
    :class="
      tone === 'error'
        ? 'bg-danger-bg text-danger-fg'
        : 'bg-warning-bg text-warning-fg'
    "
  >
    <slot />
  </div>
</template>
