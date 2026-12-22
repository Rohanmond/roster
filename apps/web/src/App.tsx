import { Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { RouteErrorBoundary } from "@/components/RouteErrorBoundary";
import { SignOutBoundary } from "@/features/auth/components/SignOutBoundary";
import { GuestOnly } from "@/routes/GuestOnly";
import {
  AppShell,
  ContactsPage,
  NotFoundPage,
  SignInPage,
  SignUpPage,
} from "@/routes/lazyPages";
import { RequireAuth } from "@/routes/RequireAuth";
import { RoutePath } from "@/routePaths";

/**
 * The route table. Access is decided by the two layout routes. While a
 * chunk loads nothing is drawn, the same as while the session check runs,
 * so a fast load never flashes a spinner. If a chunk fails to download, the
 * boundary shows a reload button instead of a blank screen.
 */
export function App() {
  return (
    <RouteErrorBoundary>
      <SignOutBoundary>
        <Suspense fallback={null}>
          <Routes>
            <Route element={<GuestOnly />}>
              <Route path={RoutePath.signIn} element={<SignInPage />} />
              <Route path={RoutePath.signUp} element={<SignUpPage />} />
            </Route>
            <Route element={<RequireAuth />}>
              <Route element={<AppShell />}>
                <Route path={RoutePath.contacts} element={<ContactsPage />} />
                <Route path={RoutePath.contact} element={<ContactsPage />} />
              </Route>
            </Route>
            <Route
              path={RoutePath.home}
              element={<Navigate to={RoutePath.contacts} replace />}
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </SignOutBoundary>
    </RouteErrorBoundary>
  );
}
