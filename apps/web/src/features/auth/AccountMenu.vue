<script setup lang="ts">
import { nextTick, useId, useTemplateRef } from "vue";
import { useAccountMenu } from "./useAccountMenu";

const { user, initials, open, signOut, isSigningOut } = useAccountMenu();
const menuId = useId();
const trigger = useTemplateRef("trigger");
const firstItem = useTemplateRef("firstItem");

async function toggle() {
  open.value = !open.value;
  if (open.value) {
    await nextTick();
    firstItem.value?.focus();
  }
}

function close() {
  open.value = false;
  trigger.value?.focus();
}
</script>

<template>
  <div v-if="user" class="relative" @keydown.esc="close">
    <button
      ref="trigger"
      type="button"
      class="flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-state-hover"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="menuId"
      @click="toggle"
    >
      <span
        class="flex size-7 shrink-0 items-center justify-center rounded-full bg-state-selected text-small font-medium text-accent-fg"
        aria-hidden="true"
      >
        {{ initials }}
      </span>
      <span class="min-w-0">
        <span class="block truncate font-medium">{{ user.name }}</span>
        <span class="block truncate text-small text-text-muted">{{
          user.email
        }}</span>
      </span>
    </button>
    <div
      v-show="open"
      :id="menuId"
      role="menu"
      class="absolute top-full left-0 z-10 mt-1 w-full md:top-auto md:bottom-full md:mt-0 md:mb-1 rounded-md border border-border-default bg-surface-raised p-1 shadow-md"
    >
      <button
        ref="firstItem"
        type="button"
        role="menuitem"
        class="flex min-h-11 w-full items-center rounded px-2 text-left hover:bg-state-hover md:min-h-8"
        :disabled="isSigningOut"
        @click="signOut"
      >
        Sign out
      </button>
    </div>
  </div>
</template>
