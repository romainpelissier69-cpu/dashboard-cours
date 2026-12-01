import { afterEach, describe, expect, it } from 'vitest';
import {
  classifyError,
  cloudConfig,
  isEmailLike,
  loadCloudBackend,
  normalizeCode,
  readAuthRedirect,
  setCloudBackendLoader,
  type CloudBackend,
} from './cloudBackend';

describe('cloudConfig', () => {
  it('needs both public settings', () => {
    expect(cloudConfig({})).toBeNull();
    expect(cloudConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBeNull();
    expect(cloudConfig({ VITE_SUPABASE_URL: ' https://x.supabase.co ', VITE_SUPABASE_ANON_KEY: ' k ' })).toEqual({
      url: 'https://x.supabase.co',
      key: 'k',
    });
  });

  it('keeps only the address of the project when a path was copied with it', () => {
    expect(cloudConfig({ VITE_SUPABASE_URL: 'https://abc.supabase.co/rest/v1/', VITE_SUPABASE_ANON_KEY: 'k' })?.url).toBe('https://abc.supabase.co');
    expect(cloudConfig({ VITE_SUPABASE_URL: 'https://abc.supabase.co/', VITE_SUPABASE_ANON_KEY: 'k' })?.url).toBe('https://abc.supabase.co');
    expect(cloudConfig({ VITE_SUPABASE_URL: 'https://', VITE_SUPABASE_ANON_KEY: 'k' })).toBeNull();
  });

  it('refuses a plain http address except on this computer', () => {
    expect(cloudConfig({ VITE_SUPABASE_URL: 'http://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'k' })).toBeNull();
    expect(cloudConfig({ VITE_SUPABASE_URL: 'http://localhost:54321', VITE_SUPABASE_ANON_KEY: 'k' })).not.toBeNull();
  });

  it('is not configured in the tests (no environment variable)', async () => {
    expect(cloudConfig()).toBeNull();
    expect(await loadCloudBackend()).toBeNull();
  });
});

describe('loadCloudBackend', () => {
  afterEach(() => setCloudBackendLoader());

  it('loads the service once', async () => {
    let loads = 0;
    const fake = {} as CloudBackend;
    setCloudBackendLoader(async () => {
      loads += 1;
      return fake;
    });
    expect(await loadCloudBackend()).toBe(fake);
    expect(await loadCloudBackend()).toBe(fake);
    expect(loads).toBe(1);
  });

  it('tries again after a failed load (offline first visit)', async () => {
    let attempts = 0;
    const fake = {} as CloudBackend;
    setCloudBackendLoader(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('chunk');
      return fake;
    });
    await expect(loadCloudBackend()).rejects.toThrow('chunk');
    expect(await loadCloudBackend()).toBe(fake);
  });
});

describe('classifyError', () => {
  it('recognises the cases explained to the user', () => {
    expect(classifyError({ message: 'revision_conflict', code: 'P0001' }).kind).toBe('conflict');
    expect(classifyError({ message: 'document_too_large' }).kind).toBe('too-large');
    // P2-M23: the bucket of the copies is missing, or refuses a file.
    expect(classifyError({ statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' }).kind).toBe('no-file-space');
    expect(classifyError({ statusCode: '413', error: 'Payload too large', message: 'The object exceeded the maximum allowed size' }).kind).toBe('file-too-large');
    expect(classifyError({ statusCode: '415', error: 'invalid_mime_type', message: 'mime type image/heic is not supported' }).kind).toBe('file-type');
    expect(classifyError({ status: 429, message: 'email rate limit exceeded' }).kind).toBe('rate-limit');
    expect(classifyError({ code: 'otp_expired', message: 'Token has expired or is invalid' }).kind).toBe('bad-code');
    expect(classifyError({ message: 'Signups not allowed for otp' }).kind).toBe('not-invited');
    expect(classifyError({ status: 401, message: 'JWT expired' }).kind).toBe('signed-out');
    expect(classifyError(new TypeError('Failed to fetch')).kind).toBe('offline');
    expect(classifyError({ name: 'AuthRetryableFetchError', message: '' }).kind).toBe('offline');
    const unknown = classifyError({ message: 'boom' });
    expect(unknown.kind).toBe('unknown');
    expect(unknown.message).toContain('(boom)');
  });
});

describe('sign-in helpers', () => {
  it('reads the return of the e-mail link', () => {
    expect(readAuthRedirect('?code=abc')).toEqual({ hasCode: true, error: null });
    expect(readAuthRedirect('?error=access_denied&error_description=Email+link+is+invalid')).toEqual({
      hasCode: false,
      error: 'Email link is invalid',
    });
    expect(readAuthRedirect('')).toEqual({ hasCode: false, error: null });
  });

  it('checks the address and the code', () => {
    expect(isEmailLike(' eleve@example.test ')).toBe(true);
    expect(isEmailLike('eleve@')).toBe(false);
    expect(normalizeCode('123 456')).toBe('123456');
    expect(normalizeCode('12345')).toBeNull();
    expect(normalizeCode('12a456')).toBeNull();
  });
});
