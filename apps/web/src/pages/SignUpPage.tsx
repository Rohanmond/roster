import { Link, useLocation } from "react-router";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { SignUpForm } from "@/features/auth/SignUpForm";
import { RoutePath } from "@/routePaths";

export function SignUpPage() {
  const { search } = useLocation();
  return (
    <AuthLayout
      title="Create account"
      footer={
        <>
          Already have an account?{" "}
          <Link
            to={{ pathname: RoutePath.signIn, search }}
            className="font-medium text-accent-fg underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <SignUpForm />
    </AuthLayout>
  );
}
