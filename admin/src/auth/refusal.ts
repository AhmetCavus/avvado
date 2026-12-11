/** Set in this tab when yappio-auth or the API refused the account, so a reload shows the refusal again. */
const REFUSED = "avvado-admin.refused";

export const NO_PERMISSION_PATH = "/no-permission";

export function isRefused(): boolean {
  try {
    return sessionStorage.getItem(REFUSED) === "1";
  } catch {
    return false;
  }
}

export function forgetRefusal(): void {
  try {
    sessionStorage.removeItem(REFUSED);
  } catch {
    // Nothing remembered without storage.
  }
}

/** Remembers the refusal and shows the no-permission page, from outside the router too. */
export function refuse(): void {
  try {
    sessionStorage.setItem(REFUSED, "1");
  } catch {
    // Without storage, a reload asks yappio-auth once more and is refused again.
  }
  window.history.replaceState(null, "", NO_PERMISSION_PATH);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
