import { beforeEach, describe, expect, it } from 'vitest';
import { charSize, formatSize, STORAGE_QUOTA, storageEntries, storageUsage } from './storage';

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

  it('counts two bytes per character on an iPhone, where half as much fits', () => {
    const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
    expect(charSize(`${iPhone} Version/18.5 Mobile/15E148 Safari/604.1`)).toBe(2);
    expect(charSize(`${iPhone} Mobile/15E148`)).toBe(2); // installed on the home screen
    expect(charSize(`${iPhone} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`)).toBe(2); // Chrome on an iPhone is WebKit
    expect(charSize('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0')).toBe(1);
    expect(charSize('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe(1);
    expect(storageUsage([['ab', 'cde']], 100, 2)).toEqual({ used: 10, ratio: 0.1, nearlyFull: false });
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
