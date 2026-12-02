// Access to the online service (P2-M14), behind an interface so tests can use a fake one.
// The real client (Supabase) is loaded on demand: it never weighs on the first load of the app.
import type { AppData } from '../../store/data';
import type { RemoteDocument } from './cloudSync';

export type CloudUser = { id: string; email: string };

export type CloudErrorKind =
  | 'offline'
  | 'not-invited'
  | 'bad-code'
  | 'rate-limit'
  | 'signed-out'
  | 'conflict'
  | 'too-large'
  /** A file refused by the bucket (P2-M23): too big, of another type, or the project is full. */
  | 'file-too-large'
  | 'file-type'
  | 'storage-full'
  /** The bucket of the copies does not exist yet in this project (script 002 not run). */
  | 'no-file-space'
  | 'unknown';

export type CloudError = { kind: CloudErrorKind; message: string };

export type CloudResult<T> = { ok: true; value: T } | { ok: false; error: CloudError };

export type SaveInput = {
  /** Revision this save replaces; null to create the account's first document. */
  expectedRevision: number | null;
  schemaVersion: number;
  data: AppData;
};

export type SavedDocument = { revision: number; updatedAt: string };

/** A file of the account (P2-M23): its path inside the account's folder, and when it was sent (ISO). */
export type StoredObject = { path: string; createdAt: string };

/**
 * The private files of the signed-in account (P2-M23, bucket `copies`). Paths are relative
 * (`<folder>/<file>`): the account's own folder is added by the implementation, so an account can only
 * ever name its own files (and the server's rules refuse anything else).
 */
export interface FileStore {
  upload(path: string, body: Blob, contentType: string): Promise<CloudResult<void>>;
  /** Short-lived addresses to read files (never public links). A path the account cannot read is absent. */
  signedUrls(paths: string[], expiresInSeconds: number): Promise<CloudResult<Record<string, string>>>;
  remove(paths: string[]): Promise<CloudResult<void>>;
  /** Every file of the account, for the cleanup of orphans. */
  list(): Promise<CloudResult<StoredObject[]>>;
}

/** A request of an OAuth client (Claude) waiting for the user's consent (P2-M24), or one already answered. */
export type ConsentRequest =
  | { answered: true; redirectUrl: string }
  | { answered: false; clientName: string; redirectUri: string; scopes: string[]; email: string };

/** An OAuth client the user allowed (Claude's connector), from Supabase Auth. */
export type ClaudeGrant = { clientId: string; clientName: string; grantedAt: string };

/** A line of the journal of Claude's changes (table claude_changes, script 003). */
export type ClaudeChange = { createdAt: string; summary: string; note: string | null };

/** What the app does about the Claude connector (P2-M24): consent page and « Claude connecté » card. */
export interface ClaudeAccess {
  consentRequest(authorizationId: string): Promise<CloudResult<ConsentRequest>>;
  /** Approves or denies; gives the address to go back to (Claude). */
  answerConsent(authorizationId: string, approve: boolean): Promise<CloudResult<string>>;
  grants(): Promise<CloudResult<ClaudeGrant[]>>;
  /** Revokes the access of one client: its sessions and refresh tokens are deleted by Supabase Auth. */
  revoke(clientId: string): Promise<CloudResult<void>>;
  /** The most recent changes written by Claude, newest first. */
  changes(limit: number): Promise<CloudResult<ClaudeChange[]>>;
}

export interface CloudBackend {
  /** The signed-in user of this browser, if any (read from the saved session). */
  getUser(): Promise<CloudUser | null>;
  /** Called when the user signs in or out (in this tab or another). Returns the unsubscribe function. */
  onUserChange(listener: (user: CloudUser | null) => void): () => void;
  /** Sends the sign-in e-mail (a link and a code). Only invited addresses get one. */
  sendCode(email: string): Promise<CloudResult<void>>;
  /** Signs in with the code of the e-mail. */
  verifyCode(email: string, code: string): Promise<CloudResult<CloudUser>>;
  signOut(): Promise<void>;
  /** The signed-in user's document, or null when the account has none yet. */
  fetchDocument(): Promise<CloudResult<RemoteDocument | null>>;
  /** Only the revision of the document (a few bytes: to check often whether the account changed). */
  fetchRevision(): Promise<CloudResult<number | null>>;
  /**
   * The document as it was at `revision` (the current one, or one of the previous versions kept by
   * the server), or null when the server no longer has it. Used as merge base when this browser lost its own.
   */
  fetchVersion(revision: number): Promise<CloudResult<RemoteDocument | null>>;
  /** Replaces the document only if the account still holds `expectedRevision` (otherwise `conflict`). */
  saveDocument(input: SaveInput): Promise<CloudResult<SavedDocument>>;
  /** The account's files (P2-M23); absent when this service has no file storage. */
  files?: FileStore;
  /** The Claude connector (P2-M24); absent when this service has none. */
  claude?: ClaudeAccess;
}

export type CloudConfig = { url: string; key: string };

/** Public settings of the service, from the build's environment variables (never a secret). */
export function cloudConfig(env: Record<string, unknown> = import.meta.env): CloudConfig | null {
  const raw = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : '';
  const key = typeof env.VITE_SUPABASE_ANON_KEY === 'string' ? env.VITE_SUPABASE_ANON_KEY.trim() : '';
  if (!raw || !key || !/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)/.test(raw)) return null;
  // Only the address of the project counts: a copied "…/rest/v1/" (REST endpoint) would break every request.
  try {
    return { url: new URL(raw).origin, key };
  } catch {
    return null;
  }
}

type Loader = () => Promise<CloudBackend | null>;

const defaultLoader: Loader = async () => {
  const config = cloudConfig();
  if (!config) return null;
  const { createSupabaseBackend } = await import('./supabaseBackend');
  return createSupabaseBackend(config);
};

let loader: Loader = defaultLoader;
let loading: Promise<CloudBackend | null> | null = null;

/**
 * The online service, loaded once; null when this build has no service configured. Rejects when the
 * client cannot be downloaded (first visit offline): the next call tries again.
 */
export function loadCloudBackend(): Promise<CloudBackend | null> {
  if (!loading) {
    const attempt = loader();
    loading = attempt;
    attempt.catch(() => {
      if (loading === attempt) loading = null;
    });
  }
  return loading;
}

/** For tests: replaces the service (pass nothing to restore the real one). */
export function setCloudBackendLoader(next?: Loader): void {
  loader = next ?? defaultLoader;
  loading = null;
}

const MESSAGES: Record<CloudErrorKind, string> = {
  offline: 'Pas de connexion au serveur. Réessaie plus tard : les données de ce navigateur ne sont pas touchées.',
  'not-invited': 'Cette adresse n’a pas de compte. Le stockage en ligne fonctionne sur invitation.',
  'bad-code': 'Code incorrect ou expiré. Vérifie le dernier e-mail reçu, ou demande un nouveau code.',
  'rate-limit': 'Trop de demandes d’e-mail. Attends quelques minutes avant de réessayer.',
  'signed-out': 'Ta connexion a expiré. Reconnecte-toi.',
  conflict: 'Ton compte a été modifié entre-temps (depuis un autre navigateur). Rien n’a été écrasé : regarde la situation ci-dessous.',
  'too-large': 'Tes données sont trop volumineuses pour être envoyées en une fois.',
  'file-too-large': 'Fichier refusé par le serveur : il dépasse 10 Mo. Réduis-le ou envoie des photos à la place.',
  'file-type': 'Fichier refusé par le serveur : seuls les photos (JPEG, PNG) et les PDF sont acceptés.',
  'storage-full': 'L’espace de fichiers du compte est plein. Supprime d’anciennes copies, puis réessaie.',
  'no-file-space': 'Photos et PDF pas encore activés sur le serveur (script 002 du guide 21).',
  unknown: 'Le serveur a refusé la demande. Réessaie ; si cela continue, garde une sauvegarde et préviens Claude.',
};

export function cloudError(kind: CloudErrorKind, detail?: string): CloudError {
  return { kind, message: detail && kind === 'unknown' ? `${MESSAGES.unknown} (${detail})` : MESSAGES[kind] };
}

/** Sorts an error of the service or of the network into one of the cases above. */
export function classifyError(error: unknown): CloudError {
  const record = (typeof error === 'object' && error !== null ? error : {}) as Record<string, unknown>;
  const text = [record.code, record.error_code, record.error, record.message, record.name]
    .filter((value): value is string => typeof value === 'string')
    .join(' ')
    .toLowerCase();
  const status = typeof record.status === 'number' ? record.status : undefined;
  if (text.includes('revision_conflict')) return cloudError('conflict');
  if (text.includes('document_too_large')) return cloudError('too-large');
  // Storage (P2-M23): the bucket is missing (script 002 not run yet), or it refused the file.
  if (text.includes('bucket not found')) return cloudError('no-file-space');
  if (text.includes('exceed_storage_size_quota') || text.includes('quota')) return cloudError('storage-full');
  if (text.includes('maximum allowed size') || text.includes('entitytoolarge') || text.includes('payload too large') || status === 413 || record.statusCode === '413')
    return cloudError('file-too-large');
  if (text.includes('mime type') || text.includes('invalid_mime_type') || text.includes('invalidmimetype')) return cloudError('file-type');
  if (text.includes('rate') || text.includes('over_email_send') || status === 429) return cloudError('rate-limit');
  if (text.includes('otp_expired') || text.includes('invalid') && text.includes('otp') || text.includes('token has expired'))
    return cloudError('bad-code');
  if (text.includes('signups not allowed') || text.includes('signup_disabled') || text.includes('user_not_found'))
    return cloudError('not-invited');
  if (text.includes('not_authenticated') || text.includes('jwt') || status === 401) return cloudError('signed-out');
  if (text.includes('failed to fetch') || text.includes('network') || text.includes('load failed') || text.includes('retryable'))
    return cloudError('offline');
  return cloudError('unknown', typeof record.message === 'string' ? record.message.slice(0, 120) : undefined);
}

/** A sign-in e-mail opened in this browser comes back as `?code=…` (or `?error_description=…`). */
export function readAuthRedirect(search: string): { hasCode: boolean; error: string | null } {
  const params = new URLSearchParams(search);
  const error = params.get('error_description') ?? params.get('error');
  return { hasCode: params.has('code'), error: error ? error.replace(/\+/g, ' ') : null };
}

/** Basic shape check of an e-mail address (the service checks it for real). */
export function isEmailLike(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** The code of the e-mail: 6 to 10 digits, spaces allowed when pasted. */
export function normalizeCode(value: string): string | null {
  const digits = value.replace(/\s/g, '');
  return /^\d{6,10}$/.test(digits) ? digits : null;
}
