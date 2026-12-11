import { webUrl } from "@/auth/auth";
import { LEGAL_PAGES } from "@/lib/legal";
import { usePreferences } from "@/lib/preferences";

/** Sits in the sidebar; the legal pages open on the main site. */
export function SiteFooter() {
  const { copy } = usePreferences();
  return (
    <footer className="site-foot is-compact">
      {/* Not a <nav> element: inside the sidebar it would inherit the main navigation styles. */}
      <div className="foot-links" role="navigation" aria-label={copy.legal.label}>
        {LEGAL_PAGES.map((page) => (
          <a key={page} href={`${webUrl}/${page}`}>
            {copy.legal.names[page]}
          </a>
        ))}
      </div>
      <div className="foot-links">
        <a href="https://yappai.de/" target="_blank" rel="noopener">
          {copy.legal.poweredBy} <strong>yappai</strong>
        </a>
      </div>
    </footer>
  );
}
