import { useEffect, useRef, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useSession } from "@/auth/SessionContext";
import { Wordmark } from "@/components/AvocadoMark";
import { LocaleSelect, ThemeButton } from "@/components/Controls";
import { SiteFooter } from "@/components/SiteFooter";
import { usePreferences } from "@/lib/preferences";

function AccessCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="access">
      <header className="access-header">
        <Link to="/" className="home-link">
          <Wordmark />
        </Link>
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

/**
 * Signing in and registering happen on yappio-auth, so this page sends the person there right
 * away. It shows itself only when a sign-in came back without success, so that cannot loop.
 */
export function AuthPage() {
  const { copy } = usePreferences();
  const { account, failed, signIn } = useSession();
  const location = useLocation();
  const returnTo = (location.state as { from?: string } | null)?.from ?? "/dashboard";
  const sent = useRef(false);

  useEffect(() => {
    if (!account && !failed && !sent.current) {
      sent.current = true;
      signIn(returnTo);
    }
  }, [account, failed, returnTo, signIn]);

  if (account) {
    return <Navigate to={returnTo} replace />;
  }
  if (!failed) {
    return null;
  }
  return (
    <AccessCard title={copy.auth.title}>
      <p className="alert error" role="alert">
        {copy.auth.failed}
      </p>
      <p>
        <button type="button" className="button" onClick={() => signIn(returnTo)}>
          {copy.auth.action}
        </button>
      </p>
      <p className="muted">{copy.auth.hint}</p>
    </AccessCard>
  );
}
