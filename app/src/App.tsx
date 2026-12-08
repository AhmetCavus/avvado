import type { ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useSession } from "@/auth/SessionContext";
import { AvvadoShell } from "@/design-system/components/AvvadoShell";
import { OnboardingPage } from "@/features/onboarding/OnboardingPage";
import { SetupGuard } from "@/features/onboarding/SetupGuard";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { DocumentsPage } from "@/features/documents/DocumentsPage";
import { DocumentDetailsPage } from "@/features/documents/DocumentDetailsPage";
import { TodosPage } from "@/features/todos/TodosPage";
import { ProcessingJobDetailsPage } from "@/features/processing/ProcessingJobDetailsPage";
import { ProcessingJobsPage } from "@/features/processing/ProcessingJobsPage";
import { DocumentSourcesPage } from "@/features/document-sources/DocumentSourcesPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { AccessPage } from "@/features/access/AccessPage";
import { AccountsPage } from "@/features/access/AccountsPage";
import { LEGAL_PAGES } from "@/lib/legal";
import { AuthPage } from "@/pages/AuthPage";
import { LandingPage } from "@/pages/LandingPage";
import { LegalPage } from "@/pages/LegalPage";

/** Signed-in people only; the API checks the same on every request. */
function AuthGuard({ children }: { children: ReactNode }) {
  const { account } = useSession();
  const location = useLocation();
  return account ? <>{children}</> : <Navigate to="/login" state={{ from: location.pathname }} replace />;
}

/** Folder sources and settings, for those who run the installation. */
const OPERATOR_PAGES = [
  { path: "/setup", element: <OnboardingPage /> },
  { path: "/processing", element: <ProcessingJobsPage /> },
  { path: "/processing/:id", element: <ProcessingJobDetailsPage /> },
  { path: "/sources", element: <DocumentSourcesPage /> },
  { path: "/settings", element: <SettingsPage /> }
];

function Workspace() {
  const { account } = useSession();
  return (
    <AvvadoShell>
      <Routes>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/documents/:id" element={<DocumentDetailsPage />} />
        <Route path="/todos" element={<TodosPage />} />
        <Route path="/access" element={<AccessPage />} />
        {/* Accounts and grants do not depend on the installation's setup. */}
        {account?.isOperator && <Route path="/accounts" element={<AccountsPage />} />}
        {account?.isOperator &&
          OPERATOR_PAGES.map(({ path, element }) => (
            <Route key={path} path={path} element={<SetupGuard>{element}</SetupGuard>} />
          ))}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AvvadoShell>
  );
}

export function App() {
  const { starting } = useSession();
  return (
    <Routes>
      {LEGAL_PAGES.map((page) => (
        <Route key={page} path={`/${page}`} element={<LegalPage page={page} />} />
      ))}
      {/* Coming back from yappio-auth, or on the way there: show nothing yet. */}
      {starting ? (
        <Route path="*" element={null} />
      ) : (
        <>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="/signup" element={<AuthPage />} />
          <Route
            path="/*"
            element={
              <AuthGuard>
                <Workspace />
              </AuthGuard>
            }
          />
        </>
      )}
    </Routes>
  );
}
