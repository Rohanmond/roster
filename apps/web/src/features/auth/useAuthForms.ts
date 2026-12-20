import { ErrorCode, signInSchema, signUpSchema } from "@roster/shared";
import { toTypedSchema } from "@vee-validate/zod";
import { useForm } from "vee-validate";
import { ref, watch } from "vue";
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
  /** True when the email belongs to an account, so the form can offer "Sign in". */
  const emailTaken = ref(false);
  const failed = ref(false);
  // A new email is a new question, so drop the "already exists" link.
  watch(email, () => (emailTaken.value = false));

  const submit = handleSubmit(async (values) => {
    emailTaken.value = false;
    failed.value = false;
    try {
      await signUp.mutateAsync(values);
      await goBack();
    } catch (error) {
      if (!(error instanceof RequestError)) throw error;
      if (error.code === ErrorCode.EMAIL_TAKEN) {
        emailTaken.value = true;
        setFieldError("email", "An account with this email already exists.");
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
