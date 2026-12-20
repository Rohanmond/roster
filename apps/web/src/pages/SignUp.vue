<script setup lang="ts">
import { useRoute } from "vue-router";
import AuthCard from "@/components/AuthCard.vue";
import { RoutePath } from "@/routePaths";
import SignUpForm from "@/features/auth/SignUpForm.vue";

const route = useRoute();
</script>

<template>
  <AuthCard title="Create account">
    <SignUpForm />
    <template #footer>
      Already have an account?
      <RouterLink
        :to="{ path: RoutePath.signIn, query: route.query }"
        class="font-medium text-accent-fg underline"
      >
        Sign in
      </RouterLink>
    </template>
  </AuthCard>
</template>
