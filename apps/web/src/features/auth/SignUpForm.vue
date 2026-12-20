<script setup lang="ts">
import { PASSWORD_MIN } from "@roster/shared";
import { RoutePath } from "@/routePaths";
import Banner from "@/components/ui/Banner.vue";
import Button from "@/components/ui/Button.vue";
import TextField from "@/components/ui/TextField.vue";
import { useSignUpForm } from "./useAuthForms";
import { useRoute } from "vue-router";

const {
  name,
  nameProps,
  email,
  emailProps,
  password,
  passwordProps,
  errors,
  emailTaken,
  failed,
  submit,
  isPending,
} = useSignUpForm();
// Keep ?redirect, so signing in from here still returns to the page asked for.
const route = useRoute();
</script>

<template>
  <form class="flex flex-col gap-4" novalidate @submit="submit">
    <Banner v-if="failed">Couldn’t create your account. Try again.</Banner>
    <fieldset :disabled="isPending" class="flex min-w-0 flex-col gap-4">
      <TextField
        v-model="name"
        v-bind="nameProps"
        label="Name"
        autocomplete="name"
        :error="errors.name"
      />
      <TextField
        v-model="email"
        v-bind="emailProps"
        label="Email"
        type="email"
        autocomplete="email"
        :error="errors.email"
      >
        <template v-if="emailTaken" #error>
          An account with this email already exists.
          <RouterLink
            :to="{ path: RoutePath.signIn, query: route.query }"
            class="font-medium text-accent-fg underline"
            >Sign in</RouterLink
          >
        </template>
      </TextField>
      <TextField
        v-model="password"
        v-bind="passwordProps"
        label="Password"
        type="password"
        autocomplete="new-password"
        :hint="`At least ${PASSWORD_MIN} characters`"
        :error="errors.password"
      />
      <Button type="submit" variant="primary" block :loading="isPending"
        >Create account
      </Button>
    </fieldset>
  </form>
</template>
