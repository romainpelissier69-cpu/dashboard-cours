// Supabase implementation of the online service (loaded on demand, see cloudBackend.ts).
// Only the public ("anon" / "publishable") key is used: what each account may read or write is
// enforced by the server's row-level security (docs/supabase/001-app-documents.sql).
import { createClient, type SupabaseClientOptions, type User } from '@supabase/supabase-js';
import {
  classifyError,
  cloudError,
  type ClaudeAccess,
  type ClaudeChange,
  type CloudBackend,
  type CloudConfig,
  type CloudUser,
  type FileStore,
  type SaveInput,
  type StoredObject,
} from './cloudBackend';
import { parisDateTime, toCloudData, type RemoteDocument } from './cloudSync';

/** Session of the account in this browser (outside the store and the exports, like the theme). */
export const AUTH_STORAGE_KEY = 'dashboard-cours:auth';

export const DOCUMENTS_TABLE = 'app_documents';
export const HISTORY_TABLE = 'app_document_history';
export const SAVE_FUNCTION = 'save_document';
/** Private bucket of the copies (P2-M23, docs/supabase/002-copies-storage.sql). */
export const FILES_BUCKET = 'copies';
/** Journal of the changes written by Claude through the connector (P2-M24, docs/supabase/003-claude-changes.sql). */
export const CLAUDE_CHANGES_TABLE = 'claude_changes';
/** Most files listed or removed per request. */
const PAGE = 1000;

type Options = {
  fetch?: typeof fetch;
  storage?: Storage;
  /** Where the link of the e-mail brings back (default: this page, without its query string). */
  redirectTo?: string;
};

function toUser(user: User | null | undefined): CloudUser | null {
  return user ? { id: user.id, email: user.email ?? '' } : null;
}

type DocumentRow = { schema_version: number; revision: number; updated_at: string; data: unknown };

function toDocument(row: DocumentRow): RemoteDocument {
  return { schemaVersion: Number(row.schema_version), revision: Number(row.revision), updatedAt: parisDateTime(row.updated_at), data: row.data };
}

export function createSupabaseBackend(config: CloudConfig, options: Options = {}): CloudBackend {
  const auth: NonNullable<SupabaseClientOptions<'public'>['auth']> = {
    storageKey: AUTH_STORAGE_KEY,
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: typeof window !== 'undefined',
  };
  if (options.storage) auth.storage = options.storage;
  const client = createClient(config.url, config.key, {
    auth,
    ...(options.fetch ? { global: { fetch: options.fetch } } : {}),
  });

  const redirectTo = () => options.redirectTo ?? `${window.location.origin}${window.location.pathname}`;

  async function currentUser(): Promise<CloudUser | null> {
    const { data } = await client.auth.getSession();
    return toUser(data.session?.user);
  }

  /** The account's own folder in front of a relative path (`<user>/<folder>/<file>`). */
  async function withOwnFolder<T>(work: (userId: string) => Promise<T>): Promise<T | { ok: false; error: ReturnType<typeof cloudError> }> {
    const user = await currentUser();
    if (!user) return { ok: false, error: cloudError('signed-out') };
    return work(user.id);
  }

  const bucket = () => client.storage.from(FILES_BUCKET);

  const files: FileStore = {
    async upload(path, body, contentType) {
      try {
        return await withOwnFolder(async (userId) => {
          // Never replaces a file (`upsert: false`): every file sent has a new name.
          const { error } = await bucket().upload(`${userId}/${path}`, body, { contentType, upsert: false, cacheControl: '3600' });
          return error ? { ok: false as const, error: classifyError(error) } : { ok: true as const, value: undefined };
        });
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },

    async signedUrls(paths, expiresInSeconds) {
      if (paths.length === 0) return { ok: true, value: {} };
      try {
        return await withOwnFolder(async (userId) => {
          const prefix = `${userId}/`;
          const { data, error } = await bucket().createSignedUrls(paths.map((p) => prefix + p), expiresInSeconds);
          if (error) return { ok: false as const, error: classifyError(error) };
          const urls: Record<string, string> = {};
          for (const item of data ?? []) {
            if (item.signedUrl && item.path?.startsWith(prefix)) urls[item.path.slice(prefix.length)] = item.signedUrl;
          }
          return { ok: true as const, value: urls };
        });
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },

    async remove(paths) {
      if (paths.length === 0) return { ok: true, value: undefined };
      try {
        return await withOwnFolder(async (userId) => {
          for (let start = 0; start < paths.length; start += PAGE) {
            const { error } = await bucket().remove(paths.slice(start, start + PAGE).map((p) => `${userId}/${p}`));
            if (error) return { ok: false as const, error: classifyError(error) };
          }
          return { ok: true as const, value: undefined };
        });
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },

    async list() {
      try {
        return await withOwnFolder(async (userId) => {
          // The bucket lists one level at a time: the account's folders, then the files of each one.
          const folders: string[] = [];
          for (let offset = 0; ; offset += PAGE) {
            const { data, error } = await bucket().list(userId, { limit: PAGE, offset });
            if (error) return { ok: false as const, error: classifyError(error) };
            for (const item of data ?? []) if (item.id === null) folders.push(item.name);
            if ((data ?? []).length < PAGE) break;
          }
          const objects: StoredObject[] = [];
          for (const folder of folders) {
            for (let offset = 0; ; offset += PAGE) {
              const { data, error } = await bucket().list(`${userId}/${folder}`, { limit: PAGE, offset });
              if (error) return { ok: false as const, error: classifyError(error) };
              for (const item of data ?? []) {
                if (item.id !== null) objects.push({ path: `${folder}/${item.name}`, createdAt: item.created_at ?? new Date(0).toISOString() });
              }
              if ((data ?? []).length < PAGE) break;
            }
          }
          return { ok: true as const, value: objects };
        });
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },
  };

  const claude: ClaudeAccess = {
    async consentRequest(authorizationId) {
      try {
        const { data, error } = await client.auth.oauth.getAuthorizationDetails(authorizationId);
        if (error || !data) return { ok: false, error: error ? classifyError(error) : cloudError('unknown') };
        if ('redirect_url' in data && !('authorization_id' in data)) return { ok: true, value: { answered: true, redirectUrl: data.redirect_url } };
        const details = data as Exclude<typeof data, { redirect_url: string }>;
        return {
          ok: true,
          value: {
            answered: false,
            clientName: details.client?.name?.trim() || 'Application sans nom',
            redirectUri: details.redirect_uri,
            scopes: details.scope ? details.scope.split(/\s+/).filter(Boolean) : [],
            email: details.user?.email ?? '',
          },
        };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },

    async answerConsent(authorizationId, approve) {
      try {
        const options = { skipBrowserRedirect: true };
        const { data, error } = approve
          ? await client.auth.oauth.approveAuthorization(authorizationId, options)
          : await client.auth.oauth.denyAuthorization(authorizationId, options);
        if (error || !data?.redirect_url) return { ok: false, error: error ? classifyError(error) : cloudError('unknown') };
        return { ok: true, value: data.redirect_url };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },

    async grants() {
      try {
        const { data, error } = await client.auth.oauth.listGrants();
        if (error) return { ok: false, error: classifyError(error) };
        return {
          ok: true,
          value: (data ?? []).map((grant) => ({ clientId: grant.client.id, clientName: grant.client.name?.trim() || 'Application sans nom', grantedAt: grant.granted_at })),
        };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },

    async revoke(clientId) {
      try {
        const { error } = await client.auth.oauth.revokeGrant({ clientId });
        return error ? { ok: false, error: classifyError(error) } : { ok: true, value: undefined };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },

    async changes(limit) {
      try {
        const { data, error } = await client
          .from(CLAUDE_CHANGES_TABLE)
          .select('created_at, summary, note')
          .order('id', { ascending: false })
          .limit(limit);
        if (error) return { ok: false, error: classifyError(error) };
        const rows = (data ?? []) as { created_at: string; summary: string; note: string | null }[];
        return { ok: true, value: rows.map((row): ClaudeChange => ({ createdAt: parisDateTime(row.created_at), summary: row.summary, note: row.note })) };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },
  };

  return {
    files,
    claude,
    getUser: currentUser,

    onUserChange(listener) {
      const { data } = client.auth.onAuthStateChange((_event, session) => listener(toUser(session?.user)));
      return () => data.subscription.unsubscribe();
    },

    async sendCode(email) {
      try {
        const { error } = await client.auth.signInWithOtp({
          email: email.trim(),
          // Accounts are created by invitation only (conception §5.6).
          options: { shouldCreateUser: false, emailRedirectTo: redirectTo() },
        });
        return error ? { ok: false, error: classifyError(error) } : { ok: true, value: undefined };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },

    async verifyCode(email, code) {
      try {
        const { data, error } = await client.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
        const user = toUser(data.user);
        if (error || !user) return { ok: false, error: error ? classifyError(error) : cloudError('bad-code') };
        return { ok: true, value: user };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },

    async signOut() {
      // "local": only this browser; the other browsers of the account stay signed in.
      await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
    },

    async fetchDocument() {
      try {
        const user = await currentUser();
        if (!user) return { ok: false, error: cloudError('signed-out') };
        const { data, error } = await client
          .from(DOCUMENTS_TABLE)
          .select('schema_version, revision, updated_at, data')
          .eq('user_id', user.id)
          .maybeSingle<DocumentRow>();
        if (error) return { ok: false, error: classifyError(error) };
        return { ok: true, value: data ? toDocument(data) : null };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },

    async fetchRevision() {
      try {
        const user = await currentUser();
        if (!user) return { ok: false, error: cloudError('signed-out') };
        const { data, error } = await client.from(DOCUMENTS_TABLE).select('revision').eq('user_id', user.id).maybeSingle<{ revision: number }>();
        if (error) return { ok: false, error: classifyError(error) };
        return { ok: true, value: data ? Number(data.revision) : null };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },

    async fetchVersion(revision) {
      try {
        const user = await currentUser();
        if (!user) return { ok: false, error: cloudError('signed-out') };
        const columns = 'schema_version, revision, updated_at, data';
        const current = await client.from(DOCUMENTS_TABLE).select(columns).eq('user_id', user.id).eq('revision', revision).maybeSingle<DocumentRow>();
        if (current.error) return { ok: false, error: classifyError(current.error) };
        if (current.data) return { ok: true, value: toDocument(current.data) };
        const old = await client
          .from(HISTORY_TABLE)
          .select(columns)
          .eq('user_id', user.id)
          .eq('revision', revision)
          .order('id', { ascending: false })
          .limit(1)
          .maybeSingle<DocumentRow>();
        if (old.error) return { ok: false, error: classifyError(old.error) };
        return { ok: true, value: old.data ? toDocument(old.data) : null };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },

    async saveDocument({ expectedRevision, schemaVersion, data }: SaveInput) {
      try {
        const { data: saved, error } = await client.rpc(SAVE_FUNCTION, {
          expected_revision: expectedRevision,
          new_schema_version: schemaVersion,
          new_data: toCloudData(data),
        });
        if (error) return { ok: false, error: classifyError(error) };
        const row = (saved ?? {}) as { revision?: number; updated_at?: string };
        if (typeof row.revision !== 'number' || typeof row.updated_at !== 'string') return { ok: false, error: cloudError('unknown') };
        return { ok: true, value: { revision: row.revision, updatedAt: parisDateTime(row.updated_at) } };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },
  };
}
