import { execFile } from "node:child_process";
import { resolve as resolvePath } from "node:path";
import { access, constants } from "node:fs/promises";
import type { TestPathEntry } from "@avvado/shared";
import appSettingModel from "../models/appSetting.model";
import type { Actor } from "../platform/access";
import { redactSecret } from "../platform/secrets";
import { logger } from "../utils/logger";
import { isHostAllowed } from "./smbHostAllowlist";

const APP_SETTING_KEY = "ocr-ai";

const SMB_PREFIXES = [/^\\\\/, /^\/\//, /^smb:\/\//i] as const;
const SMBCLIENT_CANDIDATES = ["/usr/bin/smbclient", "/bin/smbclient", "/usr/local/bin/smbclient"];

const sourceTypeOrder = ["inputPath", "exportPath", "errorPath", "processedPath"] as const;
type SmbPathType = (typeof sourceTypeOrder)[number];

const buildPathEntry = (
  sourceKey: string,
  sourceIndex: number | undefined,
  type: SmbPathType,
  path: string,
  result: TestPathEntry["result"],
  message: string
): TestPathEntry => ({
  sourceKey,
  sourceIndex,
  type,
  path,
  result,
  message
});

const smbPathError = (
  sourceKey: string,
  sourceIndex: number | undefined,
  type: SmbPathType,
  path: string,
  message: string
): TestPathEntry => buildPathEntry(sourceKey, sourceIndex, type, path, "failed", message);

const smbPathWarning = (
  sourceKey: string,
  sourceIndex: number | undefined,
  type: SmbPathType,
  path: string,
  message: string
): TestPathEntry => buildPathEntry(sourceKey, sourceIndex, type, path, "warning", message);

const smbPathSuccess = (
  sourceKey: string,
  sourceIndex: number | undefined,
  type: SmbPathType,
  path: string,
  message: string
): TestPathEntry => buildPathEntry(sourceKey, sourceIndex, type, path, "success", message);

const toNotTested = (sourceKey: string, sourceIndex: number | undefined, type: SmbPathType): TestPathEntry =>
  buildPathEntry(sourceKey, sourceIndex, type, "", "not_tested", "Not configured");

export const isSmbPath = (value?: string): boolean => {
  const path = value?.trim() ?? "";
  if (!path) {
    return false;
  }
  return SMB_PREFIXES.some((prefix) => prefix.test(path));
};

export const normalizeSmbPath = (value?: string, smbHost?: string): string | null => {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) {
    return null;
  }

  if (isSmbPath(trimmed)) {
    return trimmed;
  }

  const host = smbHost?.trim();
  if (!host) {
    return null;
  }

  if (/^[A-Za-z]:\\/.test(trimmed) || /^\//.test(trimmed)) {
    return null;
  }

  const sharePath = trimmed.replace(/^\\\\/, "").replace(/^\/+/, "").replace(/\\/g, "/");
  if (!sharePath) {
    return null;
  }

  return `//${host}/${sharePath}`;
};

type SmbPathInfo = {
  host: string;
  share: string;
  subPath: string;
};

const parseSmbPathInfo = (value: string): SmbPathInfo | null => {
  const normalized = value.trim().replace(/\\/g, "/");
  const withoutScheme = normalized.replace(/^smb:\/\//i, "").replace(/^\\\\/, "");
  const clean = withoutScheme.replace(/^\/\//, "");
  const parts = clean.split("/").filter(Boolean);
  if (parts.length < 2) {
    return null;
  }
  return {
    host: parts[0],
    share: parts[1],
    subPath: parts.slice(2).join("/")
  };
};

type SmbFailureCode = "missing-binary" | "not-allowed";
type SmbClientResult = { ok: true } | { ok: false; reason: string; code?: SmbFailureCode };
type SmbClientCommandResult =
  | { ok: true; stdout: string }
  | { ok: false; reason: string; code?: SmbFailureCode };

export type SmbFileEntry = {
  name: string;
  size: number;
  path: string;
};

const isMissingBinaryError = (error: unknown): boolean => {
  const maybeErr = error as { code?: string };
  return maybeErr?.code === "ENOENT";
};

const resolveSmbClientCommand = async (): Promise<string> => {
  const configured = process.env.SMBCLIENT_PATH?.trim();
  const candidates = [configured, ...SMBCLIENT_CANDIDATES].filter(Boolean) as string[];

  for (const candidate of candidates) {
    try {
      await access(candidate, constants.X_OK | constants.F_OK);
      logger.info(`SMBCLIENT_PATH candidate resolved: ${candidate}`);
      return candidate;
    } catch {
      if (candidate === configured) {
        logger.warn(`Configured SMBCLIENT_PATH is not executable in this process: ${candidate}`);
      }
      continue;
    }
  }

  if (configured && configured.includes("/usr/") && process.platform === "win32") {
    logger.warn(
      "SMBCLIENT_PATH points to a Unix path but server is running on win32. Run server in WSL or set SMBCLIENT_PATH to a Windows-compatible binary."
    );
  }

  try {
    const pathVar = process.env.PATH ?? "";
    const pathEntries = pathVar.split(process.platform === "win32" ? ";" : ":");
    const binaryNames = process.platform === "win32" ? ["smbclient.exe", "smbclient"] : ["smbclient"];

    for (const entry of pathEntries) {
      if (!entry.trim()) {
        continue;
      }
      for (const binary of binaryNames) {
        const candidate = resolvePath(entry.trim(), binary);
        try {
          await access(candidate, constants.X_OK | constants.F_OK);
          return candidate;
        } catch {
          continue;
        }
      }
    }
  } catch {
    // ignored
  }

  try {
    const whichCandidate = await new Promise<string | null>((resolve) => {
      execFile("which", ["smbclient"], { timeout: 1500 }, (error, stdout) => {
        if (error) {
          resolve(null);
          return;
        }
        const resolved = stdout.trim().split(/\r?\n/)[0];
        resolve(resolved || null);
      });
    });
    if (whichCandidate) {
      await access(whichCandidate, constants.X_OK | constants.F_OK);
      return whichCandidate;
    }
  } catch {
    // ignored
  }

  return "smbclient";
};

let cachedSmbClientPath: string | null = null;
const getSmbClientCommand = async (): Promise<string> => {
  if (cachedSmbClientPath) {
    return cachedSmbClientPath;
  }
  const candidate = await resolveSmbClientCommand();
  cachedSmbClientPath = candidate;
  logger.info(`Resolved smbclient command: ${candidate}`);
  return candidate;
};

const spawnSmbClient = async (
  host: string,
  share: string,
  username?: string,
  password?: string,
  timeoutMs = 5000,
  allowRetry = true,
  remoteCommand = "exit"
): Promise<SmbClientCommandResult> => {
  const target = `//${host}/${share}`;
  const userArg = `${username ?? ""}${password ? `%${password}` : ""}`;
  const args = [target, "-c", remoteCommand, "-U", userArg];
  const command = await getSmbClientCommand();

  return new Promise((resolve) => {
    const child = execFile(command, args, { timeout: timeoutMs }, (error, stdout, stderr) => {
      if (error) {
        // Not error.message: it repeats the command line, which holds the password.
      const message = (stderr || stdout || "").trim();
        if (isMissingBinaryError(error)) {
          logger.warn(
            `Failed to execute smbclient binary. command=${command}, cwd=${process.cwd()}, platform=${process.platform}, error=${
              (error as { message?: string }).message
            }`
          );
          if (allowRetry) {
            cachedSmbClientPath = null;
            spawnSmbClient(host, share, username, password, timeoutMs, false, remoteCommand)
              .then((retryResult) => resolve(retryResult))
              .catch(() =>
                resolve({
                  ok: false,
                  reason: "smbclient binary not available in this environment.",
                  code: "missing-binary"
                })
              );
            return;
          }
          resolve({
            ok: false,
            reason: "smbclient binary not available in this environment.",
            code: "missing-binary"
          });
        } else {
          resolve({
            ok: false,
            reason: message || "SMB authentication failed."
          });
        }
        return;
      }
      if (stderr && stderr.trim().length > 0) {
        resolve({
          ok: false,
          reason: stderr.trim()
        });
        return;
      }
      resolve({ ok: true, stdout: stdout ?? "" });
    });

    child.on("error", (error) => {
      if (isMissingBinaryError(error) && allowRetry) {
        logger.warn(
          `Failed to launch smbclient process. command=${command}, cwd=${process.cwd()}, platform=${process.platform}, error=${
            (error as { message?: string }).message
          }`
        );
        cachedSmbClientPath = null;
        spawnSmbClient(host, share, username, password, timeoutMs, false, remoteCommand)
          .then((retryResult) => resolve(retryResult))
          .catch(() =>
            resolve({
              ok: false,
              reason: "Unable to launch smbclient.",
            })
          );
        return;
      }

      resolve({
        ok: false,
        reason: "Unable to launch smbclient."
      });
    });
  });
};

/** The process runner; tests replace `run` to see whether smbclient would have been started. */
export const smbClient = { run: spawnSmbClient };

/** Where the allowlist comes from; tests replace `load`. */
export const smbAllowlistSource = {
  async load(): Promise<string[]> {
    const record = (await appSettingModel.model
      .findOne({ key: APP_SETTING_KEY })
      .select({ smbAllowedHosts: 1 })
      .lean()) as { smbAllowedHosts?: string[] } | null;
    return record?.smbAllowedHosts ?? [];
  }
};

/** Why an actor may not connect to a host, or `null` when it may. Operators may connect anywhere. */
export async function smbAccessDenied(actor: Actor, host: string): Promise<string | null> {
  if (actor.isOperator) {
    return null;
  }
  const allowed = await smbAllowlistSource.load();
  if (allowed.length === 0) {
    return "No SMB hosts are allowed yet. An operator has to add the host to the SMB allowlist first.";
  }
  if (!isHostAllowed(host, allowed)) {
    return `The SMB host "${host}" is not allowed. An operator can add it to the SMB allowlist.`;
  }
  return null;
}

/**
 * The only way to start smbclient. `actor` says on whose behalf the connection is made: accounts that are not
 * operators reach only hosts on the allowlist. Messages never contain the password.
 */
const runSmbClientCommand = async (
  actor: Actor,
  host: string,
  share: string,
  username?: string,
  password?: string,
  timeoutMs = 5000,
  allowRetry = true,
  remoteCommand = "exit"
): Promise<SmbClientCommandResult> => {
  const denied = await smbAccessDenied(actor, host);
  if (denied) {
    return { ok: false, reason: denied, code: "not-allowed" };
  }
  const result = await smbClient.run(host, share, username, password, timeoutMs, allowRetry, remoteCommand);
  if (result.ok) {
    return result;
  }
  return { ...result, reason: redactSecret(result.reason, password) };
};

const executeSmbClient = async (
  actor: Actor,
  host: string,
  share: string,
  username?: string,
  password?: string,
  timeoutMs = 5000,
  allowRetry = true,
  remoteCommand = "exit"
): Promise<SmbClientResult> => {
  const result = await runSmbClientCommand(actor, host, share, username, password, timeoutMs, allowRetry, remoteCommand);
  return result.ok ? { ok: true } : result;
};

const checkFilesystemAccess = async (
  sourceKey: string,
  sourceIndex: number | undefined,
  type: SmbPathType,
  path: string,
  checkWrite: boolean
): Promise<TestPathEntry> => {
  try {
    await access(path, constants.F_OK);
  } catch (error) {
    return smbPathError(
      sourceKey,
      sourceIndex,
      type,
      path,
      error instanceof Error ? `Path not reachable: ${error.message}` : "Path not reachable"
    );
  }

  if (!checkWrite) {
    return smbPathSuccess(sourceKey, sourceIndex, type, path, "Path is reachable");
  }

  try {
    await access(path, constants.R_OK | constants.W_OK);
    return smbPathSuccess(sourceKey, sourceIndex, type, path, "Read/write access available");
  } catch {
    return smbPathWarning(sourceKey, sourceIndex, type, path, "Path is reachable but read/write access is limited");
  }
};

/** smbclient reads ";" as the next command and "!" as a local shell command, even inside quotes. */
export const sanitizeSmbClientPath = (value: string): string => {
  if (/["';!\r\n]/.test(value)) {
    throw new Error("The SMB path contains characters that are not allowed.");
  }
  return value;
};

const checkSmbPathWithClient = async (
  actor: Actor,
  sourceKey: string,
  sourceIndex: number | undefined,
  type: SmbPathType,
  path: string,
  host: string,
  share: string,
  subPath: string,
  username: string,
  password: string
): Promise<TestPathEntry> => {
  if (!subPath) {
    return smbPathSuccess(sourceKey, sourceIndex, type, path, "SMB share reachable");
  }

  let command: string;
  try {
    command = `cd "${sanitizeSmbClientPath(subPath)}"; ls`;
  } catch (error) {
    return smbPathError(sourceKey, sourceIndex, type, path, (error as Error).message);
  }
  const probeResult = await executeSmbClient(actor, host, share, username, password, 5000, false, command);
  if (!probeResult.ok) {
    return smbPathError(sourceKey, sourceIndex, type, path, `SMB path not reachable: ${probeResult.reason}`);
  }

  return smbPathSuccess(sourceKey, sourceIndex, type, path, "SMB path reachable");
};

export const checkSmbPath = async (
  actor: Actor,
  sourceKey: string,
  type: SmbPathType,
  path: string | undefined,
  credentials: {
    smbHost?: string;
    smbUsername?: string;
    smbPassword?: string;
  },
  sourceIndex?: number
): Promise<TestPathEntry> => {
  logger.info(
    `checkSmbPath called: sourceKey=${sourceKey} type=${type} smbHost=${credentials.smbHost ?? "<unset>"} hasUser=${
      credentials.smbUsername ? "yes" : "no"
    }`
  );

  if (!path?.trim()) {
    return toNotTested(sourceKey, sourceIndex, type);
  }

  const normalizedPath = normalizeSmbPath(path, credentials.smbHost);
  if (!normalizedPath) {
    return smbPathError(
      sourceKey,
      sourceIndex,
      type,
      path,
      "Expected SMB-style path (//server/share/...) or smb://server/share/..."
    );
  }

  const share = parseSmbPathInfo(normalizedPath);
  if (!share) {
    return smbPathError(sourceKey, sourceIndex, type, path, "Invalid SMB path format. Use //host/share/path.");
  }

  // Before anything else, so an account learns nothing about a host it may not reach.
  const denied = await smbAccessDenied(actor, share.host);
  if (denied) {
    return smbPathError(sourceKey, sourceIndex, type, path, denied);
  }

  if (!credentials.smbUsername?.trim() || !credentials.smbPassword?.trim()) {
    return smbPathError(
      sourceKey,
      sourceIndex,
      type,
      path,
      "SMB credentials missing. Set SMB username and password first."
    );
  }

  const canProbeViaSmbClient = await executeSmbClient(
    actor,
    share.host,
    share.share,
    credentials.smbUsername,
    credentials.smbPassword
  );
  logger.info(`SMB probe result: source=${sourceKey} path=${share.host}/${share.share} ok=${canProbeViaSmbClient.ok}`);

  if (!canProbeViaSmbClient.ok) {
    // Looking at the server's own file system instead is for operators only.
    if (canProbeViaSmbClient.code === "missing-binary" && actor.isOperator) {
      const fsResult = await checkFilesystemAccess(sourceKey, sourceIndex, type, path, true);
      if (fsResult.result === "failed") {
        return {
          ...fsResult,
          result: "failed",
          message: `${fsResult.message} SMB connectivity cannot be verified because smbclient is missing.`
        };
      }

      return smbPathWarning(
        sourceKey,
        sourceIndex,
        type,
        path,
        `${fsResult.message}. SMB authentication check was skipped because smbclient is unavailable in this environment.`
      );
    }

    return smbPathError(
      sourceKey,
      sourceIndex,
      type,
      path,
      `SMB authentication failed: ${canProbeViaSmbClient.reason}`
    );
  }

  return await checkSmbPathWithClient(
    actor,
    sourceKey,
    sourceIndex,
    type,
    path,
    share.host,
    share.share,
    share.subPath,
    credentials.smbUsername,
    credentials.smbPassword
  );
};

const parseSmbLsOutput = (stdout: string, normalizedPath: string): SmbFileEntry[] => {
  return stdout
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .map((line) => {
      const match = line.match(/^\s*(.+?)\s+([A-Z]+)\s+(\d+)\s+/);
      if (!match) {
        return null;
      }

      const [, rawName, rawAttrs, rawSize] = match;
      const name = rawName.trim();
      if (!name || name === "." || name === "..") {
        return null;
      }
      if (rawAttrs.includes("D")) {
        return null;
      }
      if (!name.toLowerCase().endsWith(".pdf")) {
        return null;
      }

      return {
        name,
        size: Number(rawSize),
        path: `${normalizedPath.replace(/\/+$/, "")}/${name}`
      } satisfies SmbFileEntry;
    })
    .filter((entry): entry is SmbFileEntry => Boolean(entry));
};

export const listSmbPdfFiles = async (
  actor: Actor,
  path: string,
  credentials: {
    smbHost?: string;
    smbUsername?: string;
    smbPassword?: string;
  }
): Promise<SmbFileEntry[]> => {
  const normalizedPath = normalizeSmbPath(path, credentials.smbHost);
  if (!normalizedPath) {
    throw new Error("Invalid SMB path format.");
  }

  const share = parseSmbPathInfo(normalizedPath);
  if (!share) {
    throw new Error("Invalid SMB share path.");
  }

  if (!credentials.smbUsername?.trim() || !credentials.smbPassword?.trim()) {
    throw new Error("SMB credentials missing.");
  }

  const remoteCommand = share.subPath
    ? `cd "${sanitizeSmbClientPath(share.subPath)}"; ls`
    : "ls";
  const result = await runSmbClientCommand(
    actor,
    share.host,
    share.share,
    credentials.smbUsername,
    credentials.smbPassword,
    10000,
    true,
    remoteCommand
  );

  if (!result.ok) {
    throw new Error(result.reason);
  }

  return parseSmbLsOutput(result.stdout, normalizedPath);
};
