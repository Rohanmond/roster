import { ArrowLeft, FileQuestion } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { ButtonLink } from "@/components/ui/Button";
import { RoutePath } from "@/routePaths";

export function NotFoundPage() {
  return (
    <AuthLayout
      eyebrow={
        <span className="flex items-center gap-2 font-mono text-text-muted">
          <FileQuestion size={18} aria-hidden="true" />
          404
        </span>
      }
      title="Page not found"
      description="We couldn’t find this page. Check the address or go back to your contacts."
    >
      <ButtonLink to={RoutePath.contacts} replace variant="primary">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to contacts
      </ButtonLink>
    </AuthLayout>
  );
}
