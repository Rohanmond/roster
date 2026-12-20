<script setup lang="ts">
import { useId } from "vue";

defineProps<{
  label: string;
  type?: string;
  autocomplete?: string;
  hint?: string;
  error?: string;
}>();

const model = defineModel<string>({ default: "" });
const emit = defineEmits<{ blur: [] }>();

const id = useId();
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <label :for="id" class="font-medium">{{ label }}</label>
    <input
      :id="id"
      v-model="model"
      :type="type ?? 'text'"
      :autocomplete="autocomplete"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error || hint ? `${id}-help` : undefined"
      class="min-h-11 rounded-md border bg-surface-default px-3 text-base text-text-fg placeholder:text-text-faint focus-visible:border-2 focus-visible:border-accent-default focus-visible:outline-none md:min-h-8 md:text-body"
      :class="error ? 'border-danger-fg' : 'border-border-strong'"
      @blur="emit('blur')"
    />
    <!-- The error replaces the hint, and the field points at whichever shows. -->
    <p v-if="error" :id="`${id}-help`" class="text-small text-danger-fg">
      <slot name="error">{{ error }}</slot>
    </p>
    <p v-else-if="hint" :id="`${id}-help`" class="text-small text-text-muted">
      {{ hint }}
    </p>
  </div>
</template>
