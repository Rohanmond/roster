import { render, screen } from "@testing-library/react";
import { createElement, lazy, Suspense } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RouteErrorBoundary } from "./RouteErrorBoundary";

afterEach(() => vi.restoreAllMocks());

describe("RouteErrorBoundary", () => {
  it("shows a reload button when a lazy page fails to download", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const Broken = lazy(() =>
      Promise.reject(new Error("Failed to fetch module")),
    );

    render(
      createElement(
        RouteErrorBoundary,
        null,
        createElement(Suspense, { fallback: null }, createElement(Broken)),
      ),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn’t load this page",
    );
    expect(
      screen.getByRole("button", { name: "Reload page" }),
    ).toBeInTheDocument();
  });

  it("draws its children when nothing fails", () => {
    render(createElement(RouteErrorBoundary, null, "All good"));
    expect(screen.getByText("All good")).toBeInTheDocument();
  });
});
