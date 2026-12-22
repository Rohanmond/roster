import { Link, useLocation } from "react-router";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { SignInForm } from "@/features/auth/components/SignInForm";
import { RoutePath } from "@/routePaths";

export function SignInPage() {
  // Carry ?redirect= across, so switching to sign-up still returns to the same page.
  const { search } = useLocation();
  return (
    <AuthLayout
      title="Sign in to Roster"
      description="Welcome back. Use the demo accounts from the README to try two users at once."
      footer={
        <>
          New here?{" "}
          <Link
            to={{ pathname: RoutePath.signUp, search }}
            className="font-medium text-accent-fg hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <SignInForm />
    </AuthLayout>
  );
}
