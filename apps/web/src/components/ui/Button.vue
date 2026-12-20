<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    variant?: "primary" | "secondary" | "text" | "danger";
    type?: "button" | "submit";
    loading?: boolean;
    disabled?: boolean;
    block?: boolean;
  }>(),
  { variant: "secondary", type: "button", loading: false, disabled: false, block: false },
);

const variants = {
  primary: "bg-action-primary text-action-primary-fg shadow-sm hover:opacity-90",
  secondary:
    "bg-surface-default text-text-fg border border-border-default shadow-sm hover:bg-state-hover",
  text: "text-text-fg hover:bg-state-hover",
  danger: "bg-danger-fg text-action-primary-fg shadow-sm hover:opacity-90",
};

const classes = computed(() => [
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-3 font-medium",
  "md:min-h-8 disabled:cursor-not-allowed disabled:opacity-50",
  variants[props.variant],
  props.block ? "w-full" : "",
]);
</script>

<template>
  <!-- A loading button stays disabled while its own request runs. -->
  <button
    :type="type"
    :class="classes"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
  >
    <slot />
  </button>
</template>
