import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AccountInfo } from "@avvado/shared";
import { clientRoutes, onForbidden, requestJson } from "@/integration/yappioClient";
import { auth } from "./auth";
import { NO_PERMISSION_PATH, refuse } from "./refusal";

/** Set when a silent restore found no session, so this tab does not try again. */
const SIGNED_OUT = "avvado-admin.signedOut";

function remember(signedOut: boolean): void {
  try {
    if (signedOut) {
      sessionStorage.setItem(SIGNED_OUT, "1");
    } else {
      sessionStorage.removeItem(SIGNED_OUT);
    }
  } catch {
    // Without storage, a reload restores once more.
  }
}

function knownSignedOut(): boolean {
  try {
    return sessionStorage.getItem(SIGNED_OUT) === "1";
  } catch {
    return false;
  }
}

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
    // yappio-auth's admin client refuses accounts without the role admin or root.
    if (result.status === "error" && result.error === "access_denied") {
      refuse();
      return { leaving: false, account: null, failed: false };
    }
    return { leaving: false, account: null, failed: result.status === "error" };
  }
  // Every page but the refusal restores the session, once per tab.
  if (window.location.pathname !== NO_PERMISSION_PATH && !knownSignedOut()) {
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
    // Every route of this site is an operator route: a 403 means the account is no longer an operator.
    const unlisten = onForbidden(() => {
      remember(true);
      refuse();
      setAccount(null);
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
      unlisten();
    };
  }, []);

  const signIn = useCallback((returnTo = "/") => {
    remember(false);
    auth.signIn(returnTo).catch(() => setFailed(true));
  }, []);

  const signOut = useCallback(() => {
    remember(true);
    // Ends the yappio-auth session too and comes back to this site.
    void auth.signOut();
  }, []);

  const value = useMemo(
    () => ({ account, starting, failed, signIn, signOut }),
    [account, starting, failed, signIn, signOut]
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
