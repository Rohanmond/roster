import { Link, useLocation } from "react-router";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { SignUpForm } from "@/features/auth/components/SignUpForm";
import { RoutePath } from "@/routePaths";

export function SignUpPage() {
  const { search } = useLocation();
  return (
    <AuthLayout
      title="Create your account"
      description="Everyone signed in shares the same contact list."
      footer={
        <>
          Already have an account?{" "}
          <Link
            to={{ pathname: RoutePath.signIn, search }}
            className="font-medium text-accent-fg hover:underline"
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
