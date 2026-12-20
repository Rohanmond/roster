import { zodResolver } from "@hookform/resolvers/zod";
import { ErrorCode, PASSWORD_MIN, signUpSchema } from "@roster/shared";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Link, useLocation } from "react-router";
import { RequestError } from "@/api/client";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { RoutePath } from "@/routePaths";
import { useReturnToRequestedPage } from "./returnPath";
import { showServerFieldErrors } from "./serverErrors";
import { useSignUp } from "./session";

/** The design spec's wording for a taken email. */
const EMAIL_TAKEN_TEXT = "An account with this email already exists.";

export function SignUpForm() {
  const { register, handleSubmit, setError, getValues, control, formState } =
    useForm({
      resolver: zodResolver(signUpSchema),
      defaultValues: { name: "", email: "", password: "" },
      mode: "onTouched",
    });
  const { errors } = formState;
  const signUp = useSignUp();
  const goBack = useReturnToRequestedPage();
  const [failed, setFailed] = useState(false);
  // Keep ?redirect, so signing in from here still returns to the page asked for.
  const { search } = useLocation();

  /**
   * The email the API answered EMAIL_TAKEN for. "Taken" is derived from the
   * error code and the current value, never from the message text: once the
   * user types a different email, the "Sign in" link goes away on its own.
   */
  const [takenEmail, setTakenEmail] = useState<string | null>(null);
  const email = useWatch({ control, name: "email" });
  const emailTaken = takenEmail !== null && takenEmail === email;

  const onSubmit = handleSubmit(async (values) => {
    setFailed(false);
    try {
      await signUp.mutateAsync(values);
      await goBack();
    } catch (error) {
      if (!(error instanceof RequestError)) throw error;
      if (error.code === ErrorCode.EMAIL_TAKEN) {
        setTakenEmail(getValues("email")); // as typed, before Zod trims it
        setError("email", { type: "server", message: EMAIL_TAKEN_TEXT });
      } else if (error.code === ErrorCode.VALIDATION_FAILED) {
        showServerFieldErrors(setError, error.fieldErrors);
      } else {
        setFailed(true);
      }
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
          errorContent={
            emailTaken && (
              <>
                {EMAIL_TAKEN_TEXT}{" "}
                <Link
                  to={{ pathname: RoutePath.signIn, search }}
                  className="font-medium text-accent-fg underline"
                >
                  Sign in
                </Link>
              </>
            )
          }
        />
        <TextField
          {...register("password")}
          label="Password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN} characters`}
          error={errors.password?.message}
        />
        <Button type="submit" variant="primary" block>
          Create account
        </Button>
      </fieldset>
    </form>
  );
}
