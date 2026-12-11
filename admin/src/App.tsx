import { useEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import FolderOutlined from "@mui/icons-material/FolderOutlined";
import PeopleOutlined from "@mui/icons-material/PeopleOutlined";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import TimelineOutlined from "@mui/icons-material/TimelineOutlined";
import { webUrl } from "@/auth/auth";
import { useSession } from "@/auth/SessionContext";
import { AvvadoShell, type NavItem } from "@/design-system/components/AvvadoShell";
import { usePreferences } from "@/lib/preferences";
import { AccessCard } from "@/components/AccessCard";
import { AccountsPage } from "./features/accounts/AccountsPage";
import { DocumentSourcesPage } from "./features/document-sources/DocumentSourcesPage";
import { NoPermissionPage } from "./pages/NoPermissionPage";
import { OnboardingPage } from "./features/onboarding/OnboardingPage";
import { SetupGuard } from "./features/onboarding/SetupGuard";
import { ProcessingJobDetailsPage } from "./features/processing/ProcessingJobDetailsPage";
import { ProcessingJobsPage } from "./features/processing/ProcessingJobsPage";
import { isRefused } from "./auth/refusal";
import { SettingsPage } from "./features/settings/SettingsPage";

/** The installation's pages; until setup is complete they lead to it. */
const INSTALLATION_PAGES = [
  { path: "/setup", element: <OnboardingPage /> },
  { path: "/sources", element: <DocumentSourcesPage /> },
  { path: "/processing", element: <ProcessingJobsPage /> },
  { path: "/processing/:id", element: <ProcessingJobDetailsPage /> },
  { path: "/settings", element: <SettingsPage /> }
];

function AdminWorkspace() {
  const { copy } = usePreferences();
  const nav = copy.workspace.nav;
  const items: NavItem[] = [
    { label: nav.sources, path: "/sources", Icon: FolderOutlined },
    { label: nav.processing, path: "/processing", Icon: TimelineOutlined },
    { label: nav.settings, path: "/settings", Icon: SettingsOutlined },
    { label: nav.accounts, path: "/accounts", Icon: PeopleOutlined },
    { label: nav.mainSite, href: webUrl, Icon: ArrowBackOutlined }
  ];
  return (
    <AvvadoShell items={items}>
      <Routes>
        {INSTALLATION_PAGES.map(({ path, element }) => (
          <Route key={path} path={path} element={<SetupGuard>{element}</SetupGuard>} />
        ))}
        {/* Accounts and grants do not depend on the installation's setup. */}
        <Route path="/accounts" element={<AccountsPage />} />
        <Route path="*" element={<Navigate to="/sources" replace />} />
      </Routes>
    </AvvadoShell>
  );
}

/** Without a session the admin site sends the person to yappio-auth once; a failed sign-in shows why. */
function AdminSignIn() {
  const { copy } = usePreferences();
  const { failed, signIn } = useSession();
  const { pathname } = useLocation();
  const sent = useRef(false);

  useEffect(() => {
    if (!failed && !sent.current) {
      sent.current = true;
      signIn(pathname);
    }
  }, [failed, pathname, signIn]);

  if (!failed) {
    return null;
  }
  return (
    <AccessCard title={copy.auth.title}>
      <p className="alert error" role="alert">
        {copy.auth.failed}
      </p>
      <p>
        <button type="button" className="button" onClick={() => signIn(pathname)}>
          {copy.auth.action}
        </button>
      </p>
      <p className="muted">{copy.auth.hint}</p>
    </AccessCard>
  );
}

/** The admin site: operators only. yappio-auth refuses everyone else, and so does the API. */
export function App() {
  const { starting, account } = useSession();
  if (starting) {
    return null;
  }
  if (isRefused() || (account && !account.isOperator)) {
    return <NoPermissionPage />;
  }
  return account ? <AdminWorkspace /> : <AdminSignIn />;
}
