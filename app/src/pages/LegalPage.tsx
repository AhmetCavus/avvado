import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Wordmark } from "@/components/AvocadoMark";
import { LocaleSelect, ThemeButton } from "@/components/Controls";
import { SiteFooter } from "@/components/SiteFooter";
import { operator, operatorConfigured, type LegalPageName } from "@/lib/legal";
import { usePreferences } from "@/lib/preferences";

function Imprint() {
  const { legal } = usePreferences().copy;
  if (!operatorConfigured) {
    return (
      <p className="alert" role="note">
        {legal.missing}
      </p>
    );
  }
  return (
    <>
      <section>
        <h2>{legal.operator}</h2>
        <address>
          <strong>{operator.name}</strong>
          {operator.address.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </address>
      </section>
      <section>
        <h2>{legal.contact}</h2>
        <p>
          <a href={`mailto:${operator.email}`}>{operator.email}</a>
        </p>
      </section>
    </>
  );
}

/** Data privacy, terms and imprint: open to everyone, and linked from yappio-auth's sign-in page. */
export function LegalPage({ page }: { page: LegalPageName }) {
  const { legal } = usePreferences().copy;
  useEffect(() => window.scrollTo(0, 0), [page]);
  return (
    <div className="legal">
      <header className="legal-top">
        <Link to="/" className="home-link" aria-label={legal.back}>
          <Wordmark />
        </Link>
        <div className="header-actions">
          <LocaleSelect />
          <ThemeButton />
        </div>
      </header>
      <main className="legal-body">
        <Link className="back-link" to="/">
          ← {legal.back}
        </Link>
        <h1>{legal.names[page]}</h1>
        {page === "imprint" ? (
          <Imprint />
        ) : (
          legal[page].map((section, index) => (
            <section key={section.title}>
              <h2>
                <span>{index + 1}</span>
                {section.title}
              </h2>
              <p>{section.body}</p>
            </section>
          ))
        )}
        <p className="legal-updated">{legal.updated}</p>
      </main>
      <SiteFooter />
    </div>
  );
}
