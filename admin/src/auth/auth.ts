import { createAuth } from "yappio-client";

export const apiBase = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");
/** yappio-auth, where people sign in and manage their account. */
export const authIssuer = import.meta.env.VITE_AUTH_ISSUER || "https://auth.yappai.de";
/** The main site, for the way back and its legal pages. */
export const webUrl = (import.meta.env.VITE_WEB_URL || "https://avvado.yappai.de").replace(/\/$/, "");

/**
 * Authorization Code with PKCE; tokens stay in memory only. `avvado-admin` is yappio-auth's admin client: it admits
 * only the roles admin and root for avvado and refuses everyone else with `access_denied`.
 */
export const auth = createAuth({
  issuer: authIssuer,
  clientId: "avvado-admin",
  redirectUri: `${window.location.origin}/auth/callback`,
  // The API's resource as registered in yappio-auth; its public address unless set.
  resource: import.meta.env.VITE_API_RESOURCE || apiBase,
  locale: () => document.documentElement.lang,
  theme: () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light")
});

/** Password, second factor and signing out of yappai, on yappio-auth. */
export const accountUrl = `${authIssuer}/account?app=avvado`;
