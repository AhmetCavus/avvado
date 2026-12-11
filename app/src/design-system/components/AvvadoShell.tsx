import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import type SvgIcon from "@mui/material/SvgIcon";
import OpenInNewOutlined from "@mui/icons-material/OpenInNewOutlined";
import { accountUrl } from "@/auth/auth";
import { useSession } from "@/auth/SessionContext";
import { Wordmark } from "@/components/AvocadoMark";
import { LocaleSelect, ThemeButton } from "@/components/Controls";
import { SiteFooter } from "@/components/SiteFooter";
import { usePreferences } from "@/lib/preferences";

/** A page of this site (`path`) or the other site (`href`, opens as a normal link). */
export type NavItem = { label: string; Icon: typeof SvgIcon } & ({ path: string } | { href: string });

/** The signed-in workspace, laid out like its sister apps. Each site brings its own navigation. */
export function AvvadoShell({ items, home = "/", children }: { items: NavItem[]; home?: string; children: ReactNode }) {
  const { pathname } = useLocation();
  const { copy } = usePreferences();
  const { signOut } = useSession();
  return (
    <div className="workspace">
      <aside className="sidebar">
        <Link to={home} className="home-link">
          <Wordmark />
        </Link>
        <nav>
          <ul className="nav-list">
            {items.map((item) => (
              <li key={"path" in item ? item.path : item.href}>
                {"path" in item ? (
                  <Link
                    to={item.path}
                    className={pathname.startsWith(item.path) ? "active" : ""}
                    aria-current={pathname === item.path ? "page" : undefined}
                  >
                    <item.Icon sx={{ fontSize: 18 }} />
                    {item.label}
                  </Link>
                ) : (
                  <a href={item.href}>
                    <item.Icon sx={{ fontSize: 18 }} />
                    {item.label}
                    <OpenInNewOutlined sx={{ fontSize: 14, ml: "auto" }} aria-hidden />
                  </a>
                )}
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
