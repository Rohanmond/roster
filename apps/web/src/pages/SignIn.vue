<script setup lang="ts">
import { useRoute } from "vue-router";
import { RoutePath } from "@/routePaths";
import AuthCard from "@/components/AuthCard.vue";
import SignInForm from "@/features/auth/SignInForm.vue";

// Carry ?redirect= across, so switching to sign-up still returns to the same page.
const route = useRoute();
</script>

<template>
  <AuthCard title="Sign in">
    <SignInForm />
    <template #footer>
      No account yet?
      <RouterLink
        :to="{ path: RoutePath.signUp, query: route.query }"
        class="font-medium text-accent-fg underline"
      >
        Create one
      </RouterLink>
    </template>
  </AuthCard>
</template>
