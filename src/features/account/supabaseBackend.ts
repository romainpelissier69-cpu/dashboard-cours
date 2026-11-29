// Supabase implementation of the online service (loaded on demand, see cloudBackend.ts).
// Only the public ("anon" / "publishable") key is used: what each account may read or write is
// enforced by the server's row-level security (docs/supabase/001-app-documents.sql).
import { createClient, type SupabaseClientOptions, type User } from '@supabase/supabase-js';
import {
  classifyError,
  cloudError,
  type CloudBackend,
  type CloudConfig,
  type CloudUser,
  type SaveInput,
} from './cloudBackend';
import { parisDateTime, toCloudData, type RemoteDocument } from './cloudSync';

/** Session of the account in this browser (outside the store and the exports, like the theme). */
export const AUTH_STORAGE_KEY = 'dashboard-cours:auth';

export const DOCUMENTS_TABLE = 'app_documents';
export const SAVE_FUNCTION = 'save_document';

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

  return {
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
        if (!data) return { ok: true, value: null };
        const document: RemoteDocument = {
          schemaVersion: Number(data.schema_version),
          revision: Number(data.revision),
          updatedAt: parisDateTime(data.updated_at),
          data: data.data,
        };
        return { ok: true, value: document };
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
