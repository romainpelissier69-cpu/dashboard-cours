import { describe, expect, it } from 'vitest';
import { BUILD_INFO, builtAtLabel, shouldCheckForUpdate, UPDATE_CHECK_INTERVAL_MS, versionLabel } from './appVersion';
import { checkForUpdate } from './serviceWorkerUpdate';

describe('app version', () => {
  it('comes from the build', () => {
    // A pre-release such as "2.2.0-pre" is allowed while a version is being built.
    expect(BUILD_INFO.version).toMatch(/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/);
    expect(BUILD_INFO.builtAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  });

  it('labels the version with or without a commit', () => {
    expect(versionLabel({ version: '2.1.0', commit: 'abc1234', builtAt: '' })).toBe('2.1.0 (abc1234)');
    expect(versionLabel({ version: '2.1.0', commit: '', builtAt: '' })).toBe('2.1.0');
  });

  it('formats the build moment in French', () => {
    expect(builtAtLabel('2026-11-25 14:32')).toBe('25/11/2026 à 14:32');
    expect(builtAtLabel('inconnue')).toBe('inconnue');
  });

  it('checks for updates at most once every 5 minutes', () => {
    expect(shouldCheckForUpdate(undefined, 1000)).toBe(true);
    expect(shouldCheckForUpdate(1000, 1000 + UPDATE_CHECK_INTERVAL_MS - 1)).toBe(false);
    expect(shouldCheckForUpdate(1000, 1000 + UPDATE_CHECK_INTERVAL_MS)).toBe(true);
  });
});

describe('checkForUpdate', () => {
  const registration = (after: { installing?: object; waiting?: object } = {}) => {
    const reg = { installing: null as object | null, waiting: null as object | null, update: async () => Object.assign(reg, after) };
    return reg as unknown as ServiceWorkerRegistration;
  };

  it('is unsupported without a service worker', async () => {
    expect(await checkForUpdate(undefined)).toBe('unsupported');
    expect(await checkForUpdate({ getRegistration: async () => undefined })).toBe('unsupported');
  });

  it('says up to date when nothing new is found', async () => {
    expect(await checkForUpdate({ getRegistration: async () => registration() })).toBe('up-to-date');
  });

  it('says updating when a new worker is installing', async () => {
    expect(await checkForUpdate({ getRegistration: async () => registration({ installing: {} }) })).toBe('updating');
  });

  it('reports an error when the check fails (offline)', async () => {
    const failing = { installing: null, waiting: null, update: () => Promise.reject(new Error('offline')) };
    expect(await checkForUpdate({ getRegistration: async () => failing as unknown as ServiceWorkerRegistration })).toBe('error');
  });
});
