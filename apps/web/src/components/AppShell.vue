<script setup lang="ts">
import AccountMenu from "@/features/auth/AccountMenu.vue";
import { RoutePath } from "@/routePaths";
</script>

<template>
  <!--
    From 768 px up: a 232 px sidebar with the account menu at its foot.
    Below that, the same element becomes a top bar. The drawer comes in a later PR.
  -->
  <div class="flex min-h-dvh flex-col md:flex-row">
    <aside
      class="flex shrink-0 items-center border-b border-border-subtle bg-surface-subtle md:w-58 md:flex-col md:items-stretch md:border-r md:border-b-0"
    >
      <p class="flex h-14 items-center px-4 font-serif text-2xl">Roster</p>
      <nav aria-label="Quick views" class="hidden flex-1 px-2 md:block">
        <RouterLink
          :to="RoutePath.contacts"
          class="flex min-h-8 items-center rounded-md px-2 font-medium hover:bg-state-hover"
          active-class="bg-state-pressed"
        >
          All contacts
        </RouterLink>
      </nav>
      <div
        class="ml-auto w-56 p-2 md:ml-0 md:w-auto md:border-t md:border-border-subtle"
      >
        <AccountMenu />
      </div>
    </aside>

    <main class="min-w-0 flex-1 bg-surface-default"><slot /></main>
  </div>
</template>
