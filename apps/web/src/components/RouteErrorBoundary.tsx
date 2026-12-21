import { TriangleAlert } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

/**
 * Catches a page that failed to load (a lazy chunk that could not download,
 * after a deploy or a dropped connection) or crashed while drawing, so the
 * user sees a way forward instead of a blank screen. React only supports
 * this as a class.
 */
export class RouteErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Page failed to load", error, info.componentStack);
  }

  reload() {
    window.location.reload();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <EmptyState
          role="alert"
          tone="danger"
          icon={<TriangleAlert size={20} />}
          title="Couldn’t load this page"
          description="Check your connection, then reload. If it keeps happening, the app may have just been updated."
          actions={<Button onClick={this.reload}>Reload page</Button>}
        />
      </div>
    );
  }
}
