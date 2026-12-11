import type { ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import ChecklistOutlined from "@mui/icons-material/ChecklistOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import GridViewOutlined from "@mui/icons-material/GridViewOutlined";
import KeyOutlined from "@mui/icons-material/KeyOutlined";
import AdminPanelSettingsOutlined from "@mui/icons-material/AdminPanelSettingsOutlined";
import { adminUrl } from "@/auth/auth";
import { useSession } from "@/auth/SessionContext";
import { AvvadoShell, type NavItem } from "@/design-system/components/AvvadoShell";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { DocumentsPage } from "@/features/documents/DocumentsPage";
import { DocumentDetailsPage } from "@/features/documents/DocumentDetailsPage";
import { TodosPage } from "@/features/todos/TodosPage";
import { AccessPage } from "@/features/access/AccessPage";
import { LEGAL_PAGES } from "@/lib/legal";
import { usePreferences } from "@/lib/preferences";
import { AuthPage } from "@/pages/AuthPage";
import { LandingPage } from "@/pages/LandingPage";
import { LegalPage } from "@/pages/LegalPage";

/** Signed-in people only; the API checks the same on every request. */
function AuthGuard({ children }: { children: ReactNode }) {
  const { account } = useSession();
  const location = useLocation();
  return account ? <>{children}</> : <Navigate to="/login" state={{ from: location.pathname }} replace />;
}

/** The pages every account uses. Operators run the installation on the admin site, which this site links to. */
function Workspace() {
  const { account } = useSession();
  const { copy } = usePreferences();
  const nav = copy.workspace.nav;
  const items: NavItem[] = [
    { label: "Dashboard", path: "/dashboard", Icon: GridViewOutlined },
    { label: "Documents", path: "/documents", Icon: DescriptionOutlined },
    { label: "Tasks", path: "/todos", Icon: ChecklistOutlined },
    { label: nav.access, path: "/access", Icon: KeyOutlined },
    ...(account?.isOperator ? [{ label: nav.adminSite, href: adminUrl, Icon: AdminPanelSettingsOutlined }] : [])
  ];
  return (
    <AvvadoShell items={items}>
      <Routes>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/documents/:id" element={<DocumentDetailsPage />} />
        <Route path="/todos" element={<TodosPage />} />
        <Route path="/access" element={<AccessPage />} />
        {/* Also the old addresses of the operator pages, which are on the admin site now. */}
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
