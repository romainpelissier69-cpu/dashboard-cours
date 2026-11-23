import { beforeEach, describe, expect, it } from 'vitest';
import { formatSize, STORAGE_QUOTA, storageEntries, storageUsage } from './storage';

describe('storageUsage', () => {
  it('adds the length of keys and values', () => {
    expect(storageUsage([['ab', 'cde']], 100)).toEqual({ used: 5, ratio: 0.05, nearlyFull: false });
  });

  it('warns from 70 % of the quota', () => {
    expect(storageUsage([['k', 'x'.repeat(68)]], 100).nearlyFull).toBe(false);
    expect(storageUsage([['k', 'x'.repeat(69)]], 100).nearlyFull).toBe(true);
  });

  it('uses about 5 MB by default', () => {
    expect(STORAGE_QUOTA).toBe(5 * 1024 * 1024);
  });
});

describe('storageEntries', () => {
  beforeEach(() => localStorage.clear());

  it('reads every key of the storage', () => {
    localStorage.setItem('a', '1');
    localStorage.setItem('b', '22');
    expect(storageEntries(localStorage).sort()).toEqual([
      ['a', '1'],
      ['b', '22'],
    ]);
  });
});

describe('formatSize', () => {
  it('writes sizes in French', () => {
    expect(formatSize(10)).toBe('1 ko');
    expect(formatSize(350 * 1024)).toBe('350 ko');
    expect(formatSize(1.25 * 1024 * 1024)).toMatch(/^1,[23] Mo$/);
  });
});
