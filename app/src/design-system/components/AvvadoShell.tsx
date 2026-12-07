import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import ChecklistOutlined from "@mui/icons-material/ChecklistOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import FolderOutlined from "@mui/icons-material/FolderOutlined";
import GridViewOutlined from "@mui/icons-material/GridViewOutlined";
import KeyOutlined from "@mui/icons-material/KeyOutlined";
import PeopleOutlined from "@mui/icons-material/PeopleOutlined";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import TimelineOutlined from "@mui/icons-material/TimelineOutlined";
import { accountUrl } from "@/auth/auth";
import { useSession } from "@/auth/SessionContext";
import { Wordmark } from "@/components/AvocadoMark";
import { LocaleSelect, ThemeButton } from "@/components/Controls";
import { SiteFooter } from "@/components/SiteFooter";
import { usePreferences } from "@/lib/preferences";

const items = [
  { label: "Dashboard", path: "/dashboard", Icon: GridViewOutlined },
  { label: "Documents", path: "/documents", Icon: DescriptionOutlined },
  { label: "Tasks", path: "/todos", Icon: ChecklistOutlined }
];

const operatorItems = [
  { label: "Sources", path: "/sources", Icon: FolderOutlined },
  { label: "Processing", path: "/processing", Icon: TimelineOutlined },
  { label: "Settings", path: "/settings", Icon: SettingsOutlined }
];

/** The signed-in workspace, laid out like its sister apps. */
export function AvvadoShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { copy } = usePreferences();
  const { account, signOut } = useSession();
  const nav = copy.workspace.nav;
  const visible = [
    ...items,
    { label: nav.access, path: "/access", Icon: KeyOutlined },
    ...(account?.isOperator ? [...operatorItems, { label: nav.accounts, path: "/accounts", Icon: PeopleOutlined }] : [])
  ];
  return (
    <div className="workspace">
      <aside className="sidebar">
        <Link to="/" className="home-link">
          <Wordmark />
        </Link>
        <nav>
          <ul className="nav-list">
            {visible.map(({ label, path, Icon }) => (
              <li key={path}>
                <Link
                  to={path}
                  className={pathname.startsWith(path) ? "active" : ""}
                  aria-current={pathname === path ? "page" : undefined}
                >
                  <Icon sx={{ fontSize: 18 }} />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-controls">
            <LocaleSelect />
            <ThemeButton />
          </div>
          <a className="link" href={accountUrl}>
            {copy.auth.account}
          </a>
          <button type="button" className="link" onClick={signOut}>
            {copy.auth.signOut}
          </button>
          <SiteFooter compact />
        </div>
      </aside>
      <main className="workspace-main">
        <div>{children}</div>
      </main>
    </div>
  );
}
