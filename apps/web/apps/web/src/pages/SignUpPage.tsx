import { Link, useLocation } from "react-router";
import { AuthCard } from "@/components/AuthCard";
import { SignUpForm } from "@/features/auth/SignUpForm";
import { RoutePath } from "@/routePaths";

export function SignUpPage() {
  const { search } = useLocation();
  return (
    <AuthCard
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
    </AuthCard>
  );
}
