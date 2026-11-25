/** Version of the running code (from the build), shown in Paramètres → Version. */
export type BuildInfo = { version: string; commit: string; builtAt: string };

export const BUILD_INFO: BuildInfo = { version: __APP_VERSION__, commit: __APP_COMMIT__, builtAt: __APP_BUILT_AT__ };

/** "2.1.0 (abc1234)", or "2.1.0" without a commit. */
export function versionLabel(info: BuildInfo): string {
  return info.commit ? `${info.version} (${info.commit})` : info.version;
}

/** "25/11/2026 à 14:32" from "2026-11-25 14:32"; the raw text if it has another shape. */
export function builtAtLabel(builtAt: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})$/.exec(builtAt);
  return match ? `${match[3]}/${match[2]}/${match[1]} à ${match[4]}` : builtAt;
}

/** Minimum time between two automatic update checks (opening the app often must not spam the server). */
export const UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000;

export function shouldCheckForUpdate(lastCheck: number | undefined, now: number, interval = UPDATE_CHECK_INTERVAL_MS): boolean {
  return lastCheck === undefined || now - lastCheck >= interval;
}
