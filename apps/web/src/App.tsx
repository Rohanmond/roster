import { Navigate, Route, Routes } from "react-router";
import { AppShell } from "@/components/layout/AppShell";
import { ContactsPage } from "@/pages/ContactsPage";
import { SignInPage } from "@/pages/SignInPage";
import { SignUpPage } from "@/pages/SignUpPage";
import { GuestOnly } from "@/routes/GuestOnly";
import { RequireAuth } from "@/routes/RequireAuth";
import { RoutePath } from "@/routePaths";

/** The route table. Access is decided by the two layout routes. */
export function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path={RoutePath.signIn} element={<SignInPage />} />
        <Route path={RoutePath.signUp} element={<SignUpPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path={RoutePath.contacts} element={<ContactsPage />} />
        </Route>
      </Route>
      {/* Home and any unknown address go to the contacts (or on to sign-in). */}
      <Route path="*" element={<Navigate to={RoutePath.contacts} replace />} />
    </Routes>
  );
}
