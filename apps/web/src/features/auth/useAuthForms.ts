import { ErrorCode, signInSchema, signUpSchema } from "@roster/shared";
import { toTypedSchema } from "@vee-validate/zod";
import { useForm } from "vee-validate";
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { RequestError } from "@/api/client";
import { safeReturnPath } from "./returnPath";
import { useSignIn, useSignUp } from "./useSession";

/**
 * A field is checked when the user leaves it, then on every keystroke once it
 * has an error (design spec, "Viewing and editing"). VeeValidate calls this
 * config with the field's state each time.
 */
const lazyThenEager = (state: { errors: string[] }) => ({
  validateOnBlur: true,
  validateOnModelUpdate: state.errors.length > 0,
});

/** The design spec's wording for a taken email. */
const EMAIL_TAKEN_TEXT = "An account with this email already exists.";

/** After either form succeeds: back to the page the user asked for, if it is safe. */
function useGoBack() {
  const route = useRoute();
  const router = useRouter();
  return () => router.replace(safeReturnPath(route.query["redirect"]));
}

export function useSignInForm() {
  const {
    defineField,
    handleSubmit,
    setErrors,
    setFieldValue,
    setFieldTouched,
    errors,
  } = useForm({
    validationSchema: toTypedSchema(signInSchema),
    initialValues: { email: "", password: "" },
  });
  const [email, emailProps] = defineField("email", lazyThenEager);
  const [password, passwordProps] = defineField("password", lazyThenEager);

  const signIn = useSignIn();
  const goBack = useGoBack();
  /** The banner above the fields. Null when there is nothing to say. */
  const failure = ref<"credentials" | "other" | null>(null);

  const submit = handleSubmit(async (values) => {
    failure.value = null;
    try {
      await signIn.mutateAsync(values);
      await goBack();
    } catch (error) {
      if (!(error instanceof RequestError)) throw error;
      if (error.code === ErrorCode.VALIDATION_FAILED) {
        setErrors(error.fieldErrors);
        return;
      }
      // Keep the email, clear the password (design spec, "Sign-in and sign-up").
      failure.value =
        error.code === ErrorCode.UNAUTHENTICATED ? "credentials" : "other";
      setFieldValue("password", "", false);
      setFieldTouched("password", false);
    }
  });

  return {
    email,
    emailProps,
    password,
    passwordProps,
    errors,
    failure,
    submit,
    isPending: signIn.isPending,
  };
}

export function useSignUpForm() {
  const { defineField, handleSubmit, setErrors, setFieldError, errors } =
    useForm({
      validationSchema: toTypedSchema(signUpSchema),
      initialValues: { name: "", email: "", password: "" },
    });
  const [name, nameProps] = defineField("name", lazyThenEager);
  const [email, emailProps] = defineField("email", lazyThenEager);
  const [password, passwordProps] = defineField("password", lazyThenEager);

  const signUp = useSignUp();
  const goBack = useGoBack();
  /**
   * The email the API answered EMAIL_TAKEN for. "Taken" is derived from the
   * error code and the current value, never from the message text: once the
   * user types a different email, the "Sign in" link goes away on its own.
   */
  const takenEmail = ref<string | null>(null);
  const emailTaken = computed(
    () => takenEmail.value !== null && takenEmail.value === email.value,
  );
  const failed = ref(false);

  const submit = handleSubmit(async (values) => {
    failed.value = false;
    try {
      await signUp.mutateAsync(values);
      await goBack();
    } catch (error) {
      if (!(error instanceof RequestError)) throw error;
      if (error.code === ErrorCode.EMAIL_TAKEN) {
        takenEmail.value = email.value ?? null; // as typed, before any trimming
        setFieldError("email", EMAIL_TAKEN_TEXT);
      } else if (error.code === ErrorCode.VALIDATION_FAILED) {
        setErrors(error.fieldErrors);
      } else {
        failed.value = true;
      }
    }
  });

  return {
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
    isPending: signUp.isPending,
  };
}
