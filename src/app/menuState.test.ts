import { beforeEach, describe, expect, it } from 'vitest';
import { buildExport } from '../features/importer/importFormat';
import { toCloudData } from '../features/account/cloudSync';
import { STORAGE_KEY } from '../store/migrations';
import { pickData, useAppStore } from '../store/useAppStore';
import { resetStore } from '../test/store';
import { defaultMenuState, isGroupOpen, MENU_KEY, readMenuState, useMenuStore, writeMenuState } from './menuState';

const storageWith = (value: string | null) => ({ getItem: () => value });
const blocked = {
  getItem: (): string | null => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
};

describe('menu state', () => {
  beforeEach(() => {
    resetStore();
    useMenuStore.setState({ ...defaultMenuState(1440), revealed: [] });
  });

  it('starts open from 1280 px on, folded below it, with « Cours » unfolded', () => {
    expect(readMenuState(1280, storageWith(null))).toEqual({ open: true, groups: { cours: true, corps: false, vie: false } });
    expect(readMenuState(1279, storageWith(null)).open).toBe(false);
    expect(readMenuState(768, storageWith(null)).open).toBe(false);
  });

  it('keeps what was saved, whatever the width', () => {
    const saved = JSON.stringify({ open: false, groups: { cours: false, corps: true, vie: true } });
    expect(readMenuState(1920, storageWith(saved))).toEqual({ open: false, groups: { cours: false, corps: true, vie: true } });
  });

  it('falls back on the defaults for a broken value or a blocked storage', () => {
    for (const value of ['', '{', '12', 'null', '[]', '{"open":"yes","groups":7}']) {
      expect(readMenuState(1440, storageWith(value)), value).toEqual(defaultMenuState(1440));
    }
    expect(readMenuState(1440, storageWith('{"open":false,"groups":{"vie":true,"corps":"x"}}'))).toEqual({
      open: false,
      groups: { cours: true, corps: false, vie: true },
    });
    expect(readMenuState(1440, blocked)).toEqual(defaultMenuState(1440));
    expect(() => writeMenuState(defaultMenuState(1440), blocked)).not.toThrow();
  });

  it('remembers a change, but not a group shown for the current page', () => {
    useMenuStore.getState().reveal('vie');
    expect(isGroupOpen(useMenuStore.getState(), 'vie')).toBe(true);
    expect(localStorage.getItem(MENU_KEY)).toBeNull();

    useMenuStore.getState().setOpen(false);
    expect(JSON.parse(localStorage.getItem(MENU_KEY)!)).toEqual({ open: false, groups: { cours: true, corps: false, vie: false } });

    // Folding the revealed group folds it for good.
    useMenuStore.getState().toggleGroup('vie');
    expect(isGroupOpen(useMenuStore.getState(), 'vie')).toBe(false);
    useMenuStore.getState().toggleGroup('corps');
    expect(readMenuState().groups).toEqual({ cours: true, corps: true, vie: false });
  });

  it('never goes into the data, the exports nor the synchronisation', () => {
    useMenuStore.getState().setOpen(false);
    useMenuStore.getState().toggleGroup('corps');
    const data = pickData(useAppStore.getState());
    expect(JSON.stringify(buildExport(data, '2027-01-14'))).not.toContain('"menu"');
    expect(JSON.stringify(toCloudData(data))).not.toContain('"menu"');
    expect(localStorage.getItem(STORAGE_KEY) ?? '').not.toContain('corps');
  });
});
