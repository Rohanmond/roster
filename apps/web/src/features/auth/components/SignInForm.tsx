import { zodResolver } from "@hookform/resolvers/zod";
import { ErrorCode, signInSchema } from "@roster/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { RequestError } from "@/api/client";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/PasswordField";
import { TextField } from "@/components/ui/TextField";
import { showServerFieldErrors } from "@/lib/forms/serverErrors";
import { preloadContactsPage } from "@/routes/lazyPages";
import { useSignIn } from "../hooks/useSession";

const FIELDS = ["email", "password"] as const;

/** The banner's wording for each kind of failure. */
const FAILURE_TEXT = {
  credentials: "Email or password is incorrect",
  other: "Couldn’t sign in. Try again.",
} as const;

export function SignInForm() {
  const { register, handleSubmit, setError, resetField, formState } = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
    // Check a field when the user leaves it, then on every key after that.
    mode: "onTouched",
  });
  const { errors } = formState;
  const signIn = useSignIn();
  /** The banner above the fields. Null when there is nothing to say. */
  const [failure, setFailure] = useState<"credentials" | "other" | null>(null);

  const failureText = failure ? FAILURE_TEXT[failure] : null;

  const onSubmit = handleSubmit(async (values) => {
    setFailure(null);
    preloadContactsPage();
    try {
      // On success the session is set, and GuestOnly sends the user on.
      await signIn.mutateAsync(values);
    } catch (error) {
      if (!(error instanceof RequestError)) throw error;
      if (
        error.code === ErrorCode.VALIDATION_FAILED &&
        showServerFieldErrors(setError, error.fieldErrors, FIELDS)
      ) {
        return;
      }
      // Keep the email, clear the password (design spec, "Sign-in and sign-up").
      // resetField also forgets it was touched, so no "Enter your password" yet.
      setFailure(
        error.code === ErrorCode.UNAUTHENTICATED ? "credentials" : "other",
      );
      resetField("password");
    }
  });

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={onSubmit}>
      {failureText && <Banner>{failureText}</Banner>}
      {/* A disabled fieldset disables every field and the button inside it. */}
      <fieldset
        disabled={signIn.isPending}
        className="flex min-w-0 flex-col gap-4"
      >
        <TextField
          {...register("email")}
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
        />
        <PasswordField
          {...register("password")}
          label="Password"
          autoComplete="current-password"
          error={errors.password?.message}
        />
        <Button type="submit" variant="primary" block>
          Sign in
        </Button>
      </fieldset>
    </form>
  );
}
