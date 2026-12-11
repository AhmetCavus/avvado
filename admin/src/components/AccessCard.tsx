import type { ReactNode } from "react";
import { Wordmark } from "./AvocadoMark";
import { LocaleSelect, ThemeButton } from "./Controls";
import { SiteFooter } from "./SiteFooter";

/** The small centred card for signing in and for the no-permission page. */
export function AccessCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="access">
      <header className="access-header">
        <span className="home-link">
          <Wordmark />
        </span>
        <div className="header-actions">
          <LocaleSelect />
          <ThemeButton />
        </div>
      </header>
      <section className="access-card">
        <h1>{title}</h1>
        {children}
      </section>
      <SiteFooter />
    </main>
  );
}
