// Can this browser show and send the files of the copies now (P2-M23)? And short-lived addresses to show them.
// The online client is loaded only when a screen really needs a file.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { loadCloudBackend, type FileStore } from '../account/cloudBackend';

export type FileAccess =
  | { status: 'checking' }
  /** This build has no online service, or the service has no file storage. */
  | { status: 'no-service' }
  | { status: 'signed-out' }
  | { status: 'offline' }
  | { status: 'ready'; files: FileStore };

/** Why the files cannot be used, in plain words (null when they can). */
export function accessMessage(access: FileAccess): string | null {
  switch (access.status) {
    case 'checking':
      return 'Vérification du compte en ligne…';
    case 'no-service':
      return 'Les photos et les PDF demandent le compte en ligne, qui n’est pas disponible sur cette version de l’app. Le texte de la copie reste utilisable.';
    case 'signed-out':
      return 'Les photos et les PDF sont gardés dans ton compte en ligne : connecte-toi dans Paramètres → Compte en ligne. Le texte de la copie reste utilisable.';
    case 'offline':
      return 'Hors ligne : les photos et les PDF s’afficheront au retour du réseau. Le texte reste modifiable.';
    case 'ready':
      return null;
  }
}

function subscribeOnline(listener: () => void): () => void {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine !== false, () => true);
}

/** Whether the files can be used; nothing is loaded while `enabled` is false. */
export function useFileAccess(enabled = true): FileAccess {
  const online = useOnline();
  const [access, setAccess] = useState<FileAccess>({ status: 'checking' });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const set = (next: FileAccess) => alive && setAccess(next);
    if (!online) {
      set({ status: 'offline' });
      return;
    }
    set({ status: 'checking' });
    void (async () => {
      let backend;
      try {
        backend = await loadCloudBackend();
      } catch {
        // The client could not be downloaded (first visit offline).
        set({ status: 'offline' });
        return;
      }
      if (!backend?.files) return set({ status: 'no-service' });
      const user = await backend.getUser().catch(() => null);
      if (!user) return set({ status: 'signed-out' });
      set({ status: 'ready', files: backend.files });
    })();
    return () => {
      alive = false;
    };
  }, [enabled, online]);
  return enabled ? access : { status: 'checking' };
}

/** Life of an address to read a file; asked again a minute before it ends. */
export const SIGNED_URL_SECONDS = 600;
const cache = new Map<string, { url: string; until: number }>();

/** For tests: forgets the addresses already asked. */
export function clearSignedUrlCache(): void {
  cache.clear();
}

/** Short-lived addresses of files of the account, by path (a path missing from the result is not available). */
export function useSignedUrls(access: FileAccess, paths: readonly string[]): Record<string, string> {
  const key = paths.join('\n');
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    if (access.status !== 'ready' || !key) return;
    let alive = true;
    const wanted = key.split('\n');
    const now = Date.now();
    const known: Record<string, string> = {};
    const missing: string[] = [];
    for (const path of wanted) {
      const hit = cache.get(path);
      if (hit && hit.until > now) known[path] = hit.url;
      else missing.push(path);
    }
    setUrls(known);
    if (missing.length === 0) return;
    void access.files.signedUrls(missing, SIGNED_URL_SECONDS).then((result) => {
      if (!result.ok) return;
      const until = Date.now() + (SIGNED_URL_SECONDS - 60) * 1000;
      for (const [path, url] of Object.entries(result.value)) cache.set(path, { url, until });
      if (alive) setUrls((previous) => ({ ...previous, ...result.value }));
    });
    return () => {
      alive = false;
    };
  }, [access, key]);
  return urls;
}
