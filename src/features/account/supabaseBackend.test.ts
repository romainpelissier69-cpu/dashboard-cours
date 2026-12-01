// @vitest-environment node
// Checks what the Supabase client really sends (addresses, parameters, key) with a recording fetch:
// nothing reaches the network.
import { describe, expect, it } from 'vitest';
import { makeData, makeSubject } from '../../test/fixtures';
import { SCHEMA_VERSION } from '../../store/migrations';
import { AUTH_STORAGE_KEY, createSupabaseBackend } from './supabaseBackend';

const URL_BASE = 'https://exemple-projet.supabase.co';
const KEY = 'public-test-key';
const USER = { id: '00000000-0000-4000-8000-00000000000a', email: 'eleve@example.test', aud: 'authenticated', role: 'authenticated' };

class MemoryStorage {
  private items = new Map<string, string>();
  get length() {
    return this.items.size;
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
  clear() {
    this.items.clear();
  }
}

function base64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

const now = Math.floor(Date.now() / 1000);
const accessToken = `${base64url({ alg: 'HS256', typ: 'JWT' })}.${base64url({ sub: USER.id, exp: now + 3600, role: 'authenticated' })}.sig`;
const session = { access_token: accessToken, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'refresh', user: USER };

type Call = { url: string; method: string; headers: Headers; body: unknown };

function setup(respond: (call: Call) => { status?: number; body: unknown }) {
  const calls: Call[] = [];
  const fetchStub = async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const text = await request.text();
    let sent: unknown = null;
    try {
      sent = text ? JSON.parse(text) : null;
    } catch {
      sent = text; // A file sent to the storage (P2-M23).
    }
    const call: Call = { url: request.url, method: request.method, headers: request.headers, body: sent };
    calls.push(call);
    const { status = 200, body } = respond(call);
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  };
  const storage = new MemoryStorage();
  const backend = createSupabaseBackend(
    { url: URL_BASE, key: KEY },
    { fetch: fetchStub as typeof fetch, storage: storage as unknown as Storage, redirectTo: 'https://dashboard-cours.vercel.app/' },
  );
  return { backend, calls, storage };
}

describe('Supabase backend', () => {
  it('asks for a sign-in e-mail without ever creating an account', async () => {
    const { backend, calls } = setup(() => ({ body: {} }));
    expect(await backend.sendCode(' eleve@example.test ')).toEqual({ ok: true, value: undefined });
    const call = calls.find((c) => c.url.includes('/auth/v1/otp'))!;
    expect(call.method).toBe('POST');
    expect(call.headers.get('apikey')).toBe(KEY);
    expect(call.body).toMatchObject({ email: 'eleve@example.test', create_user: false });
    expect(call.url).toContain(`redirect_to=${encodeURIComponent('https://dashboard-cours.vercel.app/')}`);
  });

  it('explains a refused address and a too frequent request', async () => {
    const refused = setup(() => ({ status: 422, body: { code: 'otp_disabled', msg: 'Signups not allowed for otp', error_code: 'otp_disabled' } }));
    expect(await refused.backend.sendCode('inconnu@example.test')).toMatchObject({ ok: false, error: { kind: 'not-invited' } });
    const limited = setup(() => ({ status: 429, body: { code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' } }));
    expect(await limited.backend.sendCode('eleve@example.test')).toMatchObject({ ok: false, error: { kind: 'rate-limit' } });
  });

  it('signs in with the code and keeps the session under its own key', async () => {
    const { backend, calls, storage } = setup(() => ({ body: session }));
    const result = await backend.verifyCode('eleve@example.test', '123456');
    expect(result).toEqual({ ok: true, value: { id: USER.id, email: USER.email } });
    expect(calls.find((c) => c.url.includes('/auth/v1/verify'))?.body).toMatchObject({ email: 'eleve@example.test', token: '123456', type: 'email' });
    expect(storage.getItem(AUTH_STORAGE_KEY)).toContain(USER.id);
    expect(await backend.getUser()).toEqual({ id: USER.id, email: USER.email });
  });

  it('rejects a wrong code', async () => {
    const { backend } = setup(() => ({ status: 403, body: { code: 'otp_expired', msg: 'Token has expired or is invalid' } }));
    expect(await backend.verifyCode('eleve@example.test', '000000')).toMatchObject({ ok: false, error: { kind: 'bad-code' } });
  });

  it('reads only the signed-in user’s document, with the user’s token', async () => {
    const { backend, calls } = setup((call) => {
      if (call.url.includes('/auth/v1/verify')) return { body: session };
      return { body: { schema_version: 8, revision: 3, updated_at: '2026-11-29T13:05:00+00:00', data: { subjects: [] } } };
    });
    expect(await backend.fetchDocument()).toMatchObject({ ok: false, error: { kind: 'signed-out' } });
    await backend.verifyCode('eleve@example.test', '123456');
    const result = await backend.fetchDocument();
    expect(result).toEqual({ ok: true, value: { schemaVersion: 8, revision: 3, updatedAt: '2026-11-29 14:05', data: { subjects: [] } } });
    const call = calls.find((c) => c.url.includes('/rest/v1/app_documents'))!;
    expect(call.method).toBe('GET');
    expect(call.url).toContain(`user_id=eq.${USER.id}`);
    expect(call.headers.get('authorization')).toBe(`Bearer ${accessToken}`);
  });

  it('says when the account has no document yet', async () => {
    const { backend } = setup((call) => (call.url.includes('/auth/v1/verify') ? { body: session } : { body: [] }));
    await backend.verifyCode('eleve@example.test', '123456');
    // The server answers an empty list (no row): maybeSingle() turns it into null.
    const result = await backend.fetchDocument();
    expect(result.ok && result.value === null).toBe(true);
  });

  it('saves through the server function, naming the revision it replaces', async () => {
    const data = makeData({ subjects: [makeSubject()] });
    const { backend, calls } = setup((call) => {
      if (call.url.includes('/auth/v1/verify')) return { body: session };
      return { body: { revision: 4, updated_at: '2026-11-29T13:06:00Z' } };
    });
    await backend.verifyCode('eleve@example.test', '123456');
    const saved = await backend.saveDocument({ expectedRevision: 3, schemaVersion: SCHEMA_VERSION, data: { ...data, planMeta: null } as never });
    expect(saved).toEqual({ ok: true, value: { revision: 4, updatedAt: '2026-11-29 14:06' } });
    const call = calls.find((c) => c.url.endsWith('/rest/v1/rpc/save_document'))!;
    expect(call.method).toBe('POST');
    expect(call.body).toEqual({ expected_revision: 3, new_schema_version: SCHEMA_VERSION, new_data: data });
  });

  it('reads only the revision when checking whether the account changed', async () => {
    const { backend, calls } = setup((call) => (call.url.includes('/auth/v1/verify') ? { body: session } : { body: { revision: 7 } }));
    await backend.verifyCode('eleve@example.test', '123456');
    expect(await backend.fetchRevision()).toEqual({ ok: true, value: 7 });
    const call = calls.find((c) => c.url.includes('/rest/v1/app_documents'))!;
    expect(call.url).toContain('select=revision');
    expect(call.url).toContain(`user_id=eq.${USER.id}`);
  });

  it('reads a previous version from the history when the document has moved on', async () => {
    const row = { schema_version: 8, revision: 2, updated_at: '2026-11-29T13:05:00+00:00', data: { subjects: [] } };
    const { backend, calls } = setup((call) => {
      if (call.url.includes('/auth/v1/verify')) return { body: session };
      if (call.url.includes('/rest/v1/app_documents')) return { body: [] };
      return { body: row };
    });
    await backend.verifyCode('eleve@example.test', '123456');
    expect(await backend.fetchVersion(2)).toEqual({ ok: true, value: { schemaVersion: 8, revision: 2, updatedAt: '2026-11-29 14:05', data: { subjects: [] } } });
    const history = calls.find((c) => c.url.includes('/rest/v1/app_document_history'))!;
    expect(history.url).toContain('revision=eq.2');
    expect(history.url).toContain(`user_id=eq.${USER.id}`);
  });

  it('reports a conflict when the account changed in the meantime', async () => {
    const { backend } = setup((call) =>
      call.url.includes('/auth/v1/verify') ? { body: session } : { status: 400, body: { code: 'P0001', message: 'revision_conflict' } },
    );
    await backend.verifyCode('eleve@example.test', '123456');
    const saved = await backend.saveDocument({ expectedRevision: 1, schemaVersion: SCHEMA_VERSION, data: makeData() });
    expect(saved).toMatchObject({ ok: false, error: { kind: 'conflict' } });
  });

  it('reports the network being down', async () => {
    const storage = new MemoryStorage();
    const backend = createSupabaseBackend(
      { url: URL_BASE, key: KEY },
      {
        fetch: (async () => {
          throw new TypeError('Failed to fetch');
        }) as typeof fetch,
        storage: storage as unknown as Storage,
        redirectTo: 'https://dashboard-cours.vercel.app/',
      },
    );
    expect(await backend.sendCode('eleve@example.test')).toMatchObject({ ok: false, error: { kind: 'offline' } });
  });

  it('keeps the files in the signed-in account’s own folder of the private bucket (P2-M23)', async () => {
    const { backend, calls } = setup((call) => {
      if (call.url.includes('/auth/v1/verify')) return { body: session };
      if (call.url.includes('/object/sign/')) return { body: [{ path: `${USER.id}/c-1/p1.jpg`, signedURL: `/object/sign/copies/${USER.id}/c-1/p1.jpg?token=t`, error: null }] };
      if (call.url.includes('/object/list/')) {
        const prefix = (call.body as { prefix: string }).prefix;
        return prefix === USER.id
          ? { body: [{ name: 'c-1', id: null }] }
          : { body: [{ name: 'p1.jpg', id: 'x', created_at: '2026-12-01T20:00:00Z' }] };
      }
      return { body: { Key: 'copies/x' } };
    });
    const files = backend.files!;
    expect(await files.upload('c-1/p1.jpg', new Blob(['x'], { type: 'image/jpeg' }), 'image/jpeg')).toMatchObject({ ok: false, error: { kind: 'signed-out' } });
    await backend.verifyCode('eleve@example.test', '123456');

    expect(await files.upload('c-1/p1.jpg', new Blob(['x'], { type: 'image/jpeg' }), 'image/jpeg')).toEqual({ ok: true, value: undefined });
    const upload = calls.find((c) => c.method === 'POST' && c.url.includes('/storage/v1/object/copies/'))!;
    expect(upload.url).toBe(`${URL_BASE}/storage/v1/object/copies/${USER.id}/c-1/p1.jpg`);
    expect(upload.headers.get('authorization')).toBe(`Bearer ${accessToken}`);
    expect(upload.headers.get('x-upsert')).toBe('false');

    const urls = await files.signedUrls(['c-1/p1.jpg'], 600);
    expect(urls).toEqual({ ok: true, value: { 'c-1/p1.jpg': expect.stringContaining(`/storage/v1/object/sign/copies/${USER.id}/c-1/p1.jpg?token=t`) } });
    expect(calls.find((c) => c.url.includes('/object/sign/copies'))?.body).toEqual({ expiresIn: 600, paths: [`${USER.id}/c-1/p1.jpg`] });

    expect(await files.list()).toEqual({ ok: true, value: [{ path: 'c-1/p1.jpg', createdAt: '2026-12-01T20:00:00Z' }] });

    expect(await files.remove(['c-1/p1.jpg'])).toEqual({ ok: true, value: undefined });
    const removal = calls.find((c) => c.method === 'DELETE')!;
    expect(removal.url).toBe(`${URL_BASE}/storage/v1/object/copies`);
    expect(removal.body).toEqual({ prefixes: [`${USER.id}/c-1/p1.jpg`] });
  });

  it('explains a file refused by the bucket', async () => {
    const { backend } = setup((call) => {
      if (call.url.includes('/auth/v1/verify')) return { body: session };
      return { status: 413, body: { statusCode: '413', error: 'Payload too large', message: 'The object exceeded the maximum allowed size' } };
    });
    await backend.verifyCode('eleve@example.test', '123456');
    const result = await backend.files!.upload('c-1/big.pdf', new Blob(['x']), 'application/pdf');
    expect(result).toMatchObject({ ok: false, error: { kind: 'file-too-large' } });
  });
});
