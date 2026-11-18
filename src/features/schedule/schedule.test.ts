import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type BusySlot } from '../../lib/schemas';
import { makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
import { dayItems, gridRange, layoutLanes, sortBusySlots } from './schedule';

const slot = (overrides: Partial<BusySlot>): BusySlot => ({
  id: 's',
  weekday: 1,
  start: '08:00',
  end: '17:40',
  kind: 'cours',
  label: 'Lycée',
  ...overrides,
});

describe('dayItems', () => {
  const data = {
    subjects: [makeSubject()],
    fiches: [makeFiche()],
    busySlots: [slot({ id: 'lycee-lun' }), slot({ id: 'gym-mer', weekday: 3, kind: 'sport', label: 'Gym', start: '16:45', end: '19:45' })],
    manualBlocks: [{ id: 'dentiste', date: '2026-11-16', start: '18:00', end: '19:00', label: 'Dentiste' }],
    deadlines: [
      makeDeadline({ id: 'ds', date: '2026-11-16', startTime: '13:45', durationMin: 110 }),
      makeDeadline({ id: 'oral', title: 'Oral', date: '2026-11-16' }),
    ],
    revisionTasks: [
      { id: 't1', deadlineId: 'ds', ficheId: 'fiche-1', date: '2026-11-16', start: '20:00', end: '20:45', pass: 1 as const, done: true },
    ],
  };

  it('collects the items of a Monday', () => {
    const { timed, allDay } = dayItems('2026-11-16', data);
    expect(timed.map((i) => [i.key, i.kind, i.start, i.end])).toEqual([
      ['busy-lycee-lun', 'cours', 480, 1060],
      ['deadline-ds', 'echeance', 825, 935],
      ['block-dentiste', 'indispo', 1080, 1140],
      ['task-t1', 'revision', 1200, 1245],
    ]);
    expect(timed.find((i) => i.kind === 'revision')).toMatchObject({
      label: 'Asie-Pacifique',
      detail: '1re passe · DS n°2',
      done: true,
      ficheId: 'fiche-1',
      color: '#7BC4A4',
    });
    expect(allDay.map((d) => d.id)).toEqual(['oral']);
  });

  it('only shows weekly slots on their weekday', () => {
    const wednesday = dayItems('2026-11-18', data);
    expect(wednesday.timed.map((i) => i.label)).toEqual(['Gym']);
    expect(wednesday.allDay).toEqual([]);
  });
});

describe('gridRange', () => {
  it('covers the planning window and every item, in whole hours', () => {
    expect(gridRange([], DEFAULT_SETTINGS)).toEqual({ start: 420, end: 1320 });
    expect(gridRange([{ start: 400, end: 1335 }], DEFAULT_SETTINGS)).toEqual({ start: 360, end: 1380 });
  });
});

describe('layoutLanes', () => {
  it('puts overlapping items side by side', () => {
    const laid = layoutLanes([
      { id: 'a', start: 0, end: 60 },
      { id: 'b', start: 30, end: 90 },
      { id: 'c', start: 60, end: 120 },
      { id: 'd', start: 200, end: 230 },
    ]);
    expect(laid.map((i) => [i.id, i.lane, i.lanes])).toEqual([
      ['a', 0, 2],
      ['b', 1, 2],
      ['c', 0, 2],
      ['d', 0, 1],
    ]);
  });
});

describe('sortBusySlots', () => {
  it('sorts by weekday then time', () => {
    const sorted = sortBusySlots([
      slot({ id: 'c', weekday: 3 }),
      slot({ id: 'b', weekday: 1, start: '18:15' }),
      slot({ id: 'a', weekday: 1, start: '07:40' }),
    ]);
    expect(sorted.map((s) => s.id)).toEqual(['a', 'b', 'c']);
  });
});
