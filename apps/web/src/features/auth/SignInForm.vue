<script setup lang="ts">
import Banner from "@/components/ui/Banner.vue";
import Button from "@/components/ui/Button.vue";
import TextField from "@/components/ui/TextField.vue";
import { useSignInForm } from "./useAuthForms";

const {
  email,
  emailProps,
  password,
  passwordProps,
  errors,
  failure,
  submit,
  isPending,
} = useSignInForm();
</script>

<template>
  <form class="flex flex-col gap-4" novalidate @submit="submit">
    <Banner v-if="failure === 'credentials'"
      >Email or password is incorrect
    </Banner>
    <Banner v-else-if="failure === 'other'"
      >Couldn’t sign in. Try again.</Banner
    >
    <fieldset :disabled="isPending" class="flex min-w-0 flex-col gap-4">
      <TextField
        v-model="email"
        v-bind="emailProps"
        label="Email"
        type="email"
        autocomplete="email"
        :error="errors.email"
      />
      <TextField
        v-model="password"
        v-bind="passwordProps"
        label="Password"
        type="password"
        autocomplete="current-password"
        :error="errors.password"
      />
      <Button type="submit" variant="primary" block :loading="isPending"
        >Sign in
      </Button>
    </fieldset>
  </form>
</template>
