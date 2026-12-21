import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { App } from "./App";
import { createQueryClient } from "./lib/queryClient";
import { applyTheme, getTheme } from "./lib/theme";
// Self-hosted fonts from the design spec: Geist, Geist Mono, Instrument Serif.
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/instrument-serif";
import "./styles.css";

// public/theme-init.js already applied a saved pick before the first paint.
// Applying it again here covers that script failing to load.
applyTheme(getTheme(), document.documentElement);

const queryClient = createQueryClient();
// A data router, so a form with unsaved edits can block navigation. One
// catch-all route hands every address to App's own route table.
const router = createBrowserRouter([{ path: "*", element: <App /> }]);

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element");

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
