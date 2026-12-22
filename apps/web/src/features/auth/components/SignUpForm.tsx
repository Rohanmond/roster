import { zodResolver } from "@hookform/resolvers/zod";
import { ErrorCode, PASSWORD_MIN, signUpSchema } from "@roster/shared";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Link, useLocation } from "react-router";
import { RequestError } from "@/api/client";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/PasswordField";
import { TextField } from "@/components/ui/TextField";
import { RoutePath } from "@/routePaths";
import { showServerFieldErrors } from "@/lib/forms/serverErrors";
import { preloadContactsPage } from "@/routes/lazyPages";
import { useSignUp } from "../hooks/useSession";

/** The design spec's wording for a taken email. */
const EMAIL_TAKEN_TEXT = "An account with this email already exists.";
const FIELDS = ["name", "email", "password"] as const;

export function SignUpForm() {
  const { register, handleSubmit, setError, control, formState } = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
    mode: "onTouched",
  });
  const { errors } = formState;
  const signUp = useSignUp();
  const [failed, setFailed] = useState(false);
  const { search } = useLocation();
  const password = useWatch({ control, name: "password" });

  /**
   * The link shows only while the email's error IS the taken one. The error's
   * type carries the code, so we never compare message text, and any other
   * error on the field (Zod's or the server's) shows as itself. Typing clears
   * the error on its own, and the link goes with it.
   */
  const emailTaken = errors.email?.type === ErrorCode.EMAIL_TAKEN;

  const passwordHint =
    password.length < PASSWORD_MIN
      ? `At least ${PASSWORD_MIN} characters`
      : undefined;

  const emailErrorContent = emailTaken ? (
    <>
      {EMAIL_TAKEN_TEXT}{" "}
      <Link
        to={{ pathname: RoutePath.signIn, search }}
        className="font-medium text-accent-fg underline"
      >
        Sign in
      </Link>
    </>
  ) : null;

  const onSubmit = handleSubmit(async (values) => {
    setFailed(false);
    preloadContactsPage();
    try {
      await signUp.mutateAsync(values);
    } catch (error) {
      if (!(error instanceof RequestError)) throw error;
      if (error.code === ErrorCode.EMAIL_TAKEN) {
        setError("email", {
          type: ErrorCode.EMAIL_TAKEN,
          message: EMAIL_TAKEN_TEXT,
        });
        return;
      }

      const shown =
        error.code === ErrorCode.VALIDATION_FAILED &&
        showServerFieldErrors(setError, error.fieldErrors, FIELDS);
      if (!shown) setFailed(true);
    }
  });

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={onSubmit}>
      {failed && <Banner>Couldn’t create your account. Try again.</Banner>}
      <fieldset
        disabled={signUp.isPending}
        className="flex min-w-0 flex-col gap-4"
      >
        <TextField
          {...register("name")}
          label="Name"
          autoComplete="name"
          error={errors.name?.message}
        />
        <TextField
          {...register("email")}
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          errorContent={emailErrorContent}
        />
        <PasswordField
          {...register("password")}
          label="Password"
          autoComplete="new-password"
          hint={passwordHint}
          error={errors.password?.message}
        />
        <Button type="submit" variant="primary" block>
          Create account
        </Button>
      </fieldset>
    </form>
  );
}
