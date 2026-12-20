import { Link, useLocation } from "react-router";
import { AuthCard } from "@/components/AuthCard";
import { SignInForm } from "@/features/auth/SignInForm";
import { RoutePath } from "@/routePaths";

export function SignInPage() {
  // Carry ?redirect= across, so switching to sign-up still returns to the same page.
  const { search } = useLocation();
  return (
    <AuthCard
      title="Sign in"
      footer={
        <>
          No account yet?{" "}
          <Link
            to={{ pathname: RoutePath.signUp, search }}
            className="font-medium text-accent-fg underline"
          >
            Create one
          </Link>
        </>
      }
    >
      <SignInForm />
    </AuthCard>
  );
}
