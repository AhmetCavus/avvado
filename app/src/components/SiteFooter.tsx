import { Link } from "react-router-dom";
import { FAMILY, LEGAL_PAGES } from "@/lib/legal";
import { usePreferences } from "@/lib/preferences";
import { Wordmark } from "./AvocadoMark";

/** The full form closes the public pages; the compact one sits in the workspace sidebar. */
export function SiteFooter({ compact = false }: { compact?: boolean }) {
  const { copy } = usePreferences();
  return (
    <footer className={compact ? "site-foot is-compact" : "site-foot"}>
      {!compact && (
        <>
          <Link to="/" className="home-link">
            <Wordmark />
          </Link>
          <p>{copy.landing.tagline}</p>
        </>
      )}
      {/* Not a <nav> element: inside the sidebar it would inherit the main navigation styles. */}
      <div className="foot-links" role="navigation" aria-label={copy.legal.label}>
        {LEGAL_PAGES.map((page) => (
          <Link key={page} to={`/${page}`}>
            {copy.legal.names[page]}
          </Link>
        ))}
      </div>
      <div className="foot-links">
        {!compact &&
          FAMILY.map((app) => (
            <a key={app} href={`https://${app}.yappai.de/`} target="_blank" rel="noopener">
              {app}
            </a>
          ))}
        <a href="https://yappai.de/" target="_blank" rel="noopener">
          {copy.legal.poweredBy} <strong>yappai</strong>
        </a>
      </div>
    </footer>
  );
}
