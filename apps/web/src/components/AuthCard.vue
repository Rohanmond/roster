<script setup lang="ts">
defineProps<{ title: string }>();
</script>

<template>
  <!-- One 360 px column, centred, with 16 px side padding on phones. -->
  <main
    class="flex min-h-dvh items-start justify-center bg-surface-canvas px-4 pt-24"
  >
    <div class="flex w-full max-w-90 flex-col gap-6">
      <p class="font-serif text-3xl leading-none">Roster</p>
      <h1 class="text-page-title">{{ title }}</h1>
      <slot />
      <p class="text-text-muted"><slot name="footer" /></p>
    </div>
  </main>
</template>
