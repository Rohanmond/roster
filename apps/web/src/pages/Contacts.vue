<script setup lang="ts">
import { useSession } from "@/features/auth/useSession";

const { data: user } = useSession();
</script>

<template>
  <header class="flex h-14 items-center border-b border-border-subtle px-4">
    <h1 class="text-page-title">All contacts</h1>
  </header>
  <!-- Placeholder until the contact list lands in the next PR. -->
  <p class="p-4 text-text-muted">Signed in as {{ user?.name }}.</p>
</template>
