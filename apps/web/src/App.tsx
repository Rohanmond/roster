import { Navigate, Route, Routes } from "react-router";
import { ContactsPage } from "@/pages/ContactsPage";
import { SignInPage } from "@/pages/SignInPage";
import { SignUpPage } from "@/pages/SignUpPage";
import { RoutePath } from "@/routePaths";

/**
 * The route table. The sign-in PR wraps these in the `GuestOnly` and
 * `RequireAuth` layout routes; for now every page is open.
 */
export function App() {
  return (
    <Routes>
      <Route path={RoutePath.signIn} element={<SignInPage />} />
      <Route path={RoutePath.signUp} element={<SignUpPage />} />
      <Route path={RoutePath.contacts} element={<ContactsPage />} />
      {/* Home and any unknown address go to the contacts. */}
      <Route path="*" element={<Navigate to={RoutePath.contacts} replace />} />
    </Routes>
  );
}
