import { isRouteErrorResponse, useRouteError } from "react-router";

/**
 * Shown when a page throws while rendering or loading. Without it React
 * Router shows its own developer screen; with it, the user gets one sentence
 * and a way out, and the error still reaches the console.
 */
export function RouteError() {
  const error = useRouteError();
  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : undefined;

  return (
    <main
      role="alert"
      className="flex min-h-dvh flex-col items-start gap-2 bg-surface-canvas p-8"
    >
      <h1 className="text-page-title">Something went wrong.</h1>
      <p className="text-text-muted">
        Reload the page to try again. Your filters are kept in the address.
      </p>
      {detail && <p className="text-small text-text-muted">{detail}</p>}
      <button
        type="button"
        className="font-medium text-accent-fg underline"
        onClick={() => window.location.reload()}
      >
        Reload
      </button>
    </main>
  );
}
