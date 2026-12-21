import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { App } from "./App";
import { createQueryClient } from "./lib/queryClient";
import { applyTheme, readTheme } from "./lib/theme";
// Self-hosted fonts from the design spec: Geist, Geist Mono, Instrument Serif.
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/instrument-serif";
import "./styles.css";

// A saved theme pick applies before the first paint. With none, the CSS
// follows the device on its own.
applyTheme(readTheme(localStorage), document.documentElement);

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
