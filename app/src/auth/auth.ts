import { createAuth } from "yappio-client";

export const apiBase = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");
/** yappio-auth, where people sign in, register and manage their account. */
export const authIssuer = import.meta.env.VITE_AUTH_ISSUER || "https://auth.yappai.de";

/** Authorization Code with PKCE; tokens stay in memory only. */
export const auth = createAuth({
  issuer: authIssuer,
  clientId: "avvado-web",
  redirectUri: `${window.location.origin}/auth/callback`,
  // The API's resource as registered in yappio-auth; its public address unless set.
  resource: import.meta.env.VITE_API_RESOURCE || apiBase,
  locale: () => document.documentElement.lang,
  theme: () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light")
});

/** Password, second factor and account deletion, on yappio-auth. */
export const accountUrl = `${authIssuer}/account?app=avvado`;
