import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AccountInfo } from "@avvado/shared";
import { clientRoutes, requestJson } from "@/integration/yappioClient";
import { LEGAL_PAGES } from "@/lib/legal";
import { auth } from "./auth";

/** Set when a silent restore found no session, so this tab does not try again. */
const SIGNED_OUT = "avvado.signedOut";

function remember(signedOut: boolean): void {
  try {
    if (signedOut) {
      sessionStorage.setItem(SIGNED_OUT, "1");
    } else {
      sessionStorage.removeItem(SIGNED_OUT);
    }
  } catch {
    // Without storage, a reload of a workspace page restores once more.
  }
}

function knownSignedOut(): boolean {
  try {
    return sessionStorage.getItem(SIGNED_OUT) === "1";
  } catch {
    return false;
  }
}

const PUBLIC_PATHS = ["/", "/login", "/signup", ...LEGAL_PAGES.map((page) => `/${page}`)];

type Start = { leaving: boolean; account: AccountInfo | null; failed: boolean };

async function start(): Promise<Start> {
  if (auth.isRedirect()) {
    const result = await auth.handleRedirect();
    // handleRedirect put the page's own address back; let the router see it.
    window.dispatchEvent(new PopStateEvent("popstate"));
    if (result.status === "signed_in") {
      remember(false);
      return { leaving: false, account: await requestJson<AccountInfo>(clientRoutes.account), failed: false };
    }
    remember(true);
    return { leaving: false, account: null, failed: result.status === "error" };
  }
  if (!PUBLIC_PATHS.includes(window.location.pathname) && !knownSignedOut()) {
    await auth.restore();
    return { leaving: true, account: null, failed: false };
  }
  return { leaving: false, account: null, failed: false };
}

// Once per page load: a redirect's code can be used only once, and StrictMode runs effects twice.
let started: Promise<Start> | undefined;

interface Session {
  account: AccountInfo | null;
  /** Coming back from yappio-auth, or on the way there. */
  starting: boolean;
  /** The last sign-in came back without success. */
  failed: boolean;
  signIn: (returnTo?: string) => void;
  signOut: () => void;
  /** Loads the account again, e.g. after a request or to show today's AI usage. */
  refreshAccount: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [starting, setStarting] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = auth.subscribe((event) => {
      if (event.type === "signed_out") {
        setAccount(null);
      }
    });
    started ??= start().catch(() => ({ leaving: false, account: null, failed: true }));
    void started.then((result) => {
      if (active && !result.leaving) {
        setAccount(result.account);
        setFailed(result.failed);
        setStarting(false);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback((returnTo = "/dashboard") => {
    remember(false);
    auth.signIn(returnTo).catch(() => setFailed(true));
  }, []);

  const signOut = useCallback(() => {
    remember(true);
    // Ends the yappio-auth session too and comes back to the start page.
    void auth.signOut();
  }, []);

  const refreshAccount = useCallback(async () => {
    setAccount(await requestJson<AccountInfo>(clientRoutes.account));
  }, []);

  const value = useMemo(
    () => ({ account, starting, failed, signIn, signOut, refreshAccount }),
    [account, starting, failed, signIn, signOut, refreshAccount]
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error("SessionProvider is missing.");
  }
  return value;
}
