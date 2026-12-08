/**
 * The SMB hosts that accounts other than operators may reach. Entries are exact host names or IP addresses:
 * no path, port, wildcard or whitespace, because each of those would let an entry match more than intended.
 */
const HOST_NAME = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;
const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

export class InvalidAllowedHostError extends Error {
  constructor(readonly entry: string) {
    super(`"${entry}" is not a valid SMB host. Enter a host name or an IP address, without path, port or wildcard.`);
  }
}

/** Checks and normalizes the list an operator entered: trimmed, lowercase, without duplicates or empty lines. */
export function normalizeAllowedHosts(entries: unknown): string[] {
  if (!Array.isArray(entries)) {
    throw new Error("The SMB host allowlist must be a list.");
  }
  const hosts = new Set<string>();
  for (const raw of entries) {
    const entry = String(raw ?? "").trim().toLowerCase();
    if (!entry) {
      continue;
    }
    if (!HOST_NAME.test(entry) && !IPV4.test(entry)) {
      throw new InvalidAllowedHostError(String(raw).trim());
    }
    hosts.add(entry);
  }
  return [...hosts];
}

/** Exact match, ignoring case. */
export const isHostAllowed = (host: string, allowedHosts: readonly string[]): boolean =>
  allowedHosts.includes(host.trim().toLowerCase());
