import { describe, expect, it } from 'vitest';
import { makeData, makeDeadline, makeSubject } from '../../test/fixtures';
import { AGENDA_LAYERS, type AgendaEntry } from './agenda';
import { dayRows, monthDots, selectedDay, weekRows } from './phoneAgenda';

const all = new Set(AGENDA_LAYERS);
// 2026-11-30 is a Monday.
const data = makeData({
  subjects: [makeSubject({ id: 'maths', name: 'Maths', color: '#4F7CF0' })],
  busySlots: [{ id: 'b1', weekday: 1, start: '08:00', end: '10:00', kind: 'cours', label: 'Maths', subjectId: 'maths' }],
  deadlines: [
    makeDeadline({ id: 'd1', subjectId: 'maths', date: '2026-11-30', title: 'DS', startTime: '14:00', durationMin: 60 }),
    makeDeadline({ id: 'd2', subjectId: 'maths', date: '2026-11-30', title: 'Rendu' }),
  ],
  events: [
    { id: 'e1', title: 'Anniversaire', date: '2026-11-30', category: 'anniversaire', blocksRevision: false },
    { id: 'e2', title: 'Dentiste', date: '2026-11-30', start: '17:00', end: '18:00', category: 'rdv', blocksRevision: false },
    { id: 'e3', title: 'Exercices', date: '2026-12-01', category: 'devoir', subjectId: 'maths', blocksRevision: false },
  ],
});

describe('dayRows', () => {
  it('puts all-day rows first, then timed rows by hour, with classes included', () => {
    const rows = dayRows('2026-11-30', data, all);
    expect(rows.map((r) => r.label)).toEqual(['Rendu', 'Anniversaire', 'Maths', 'DS', 'Dentiste']);
    expect(rows[2]).toMatchObject({ allDay: false, start: '08:00', end: '10:00', color: '#4F7CF0', ref: { type: 'busy', id: 'b1' } });
    expect(rows[0]).toMatchObject({ allDay: true, layer: 'echeance' });
  });
  it('hides a switched-off layer but always keeps classes', () => {
    const visible = new Set(AGENDA_LAYERS.filter((l) => l !== 'echeance' && l !== 'rdv'));
    expect(dayRows('2026-11-30', data, visible).map((r) => r.label)).toEqual(['Anniversaire', 'Maths']);
  });
  it('marks homework so it can be ticked', () => {
    expect(dayRows('2026-12-01', data, all)[0]).toMatchObject({ label: 'Exercices', category: 'devoir' });
  });
});

describe('weekRows', () => {
  it('gives one entry per day, empty days included', () => {
    const week = weekRows(['2026-11-30', '2026-12-01', '2026-12-02'], data, all);
    expect(week.map((d) => d.rows.length)).toEqual([5, 1, 0]);
  });
});

describe('monthDots', () => {
  const entry = (layer: AgendaEntry['layer'], color?: string, key = Math.random().toString()): AgendaEntry => ({
    key,
    layer,
    title: 't',
    ref: { type: 'event', id: key },
    subjectColor: color,
  });
  it('shows one dot per kind and counts what does not fit', () => {
    const { dots, more } = monthDots([entry('rdv'), entry('rdv'), entry('echeance', '#fff'), entry('perso'), entry('sortie')]);
    expect(dots).toHaveLength(3);
    expect(more).toBe(2);
  });
  it('has no dot for an empty day', () => {
    expect(monthDots([])).toEqual({ dots: [], more: 0 });
  });
});

describe('selectedDay', () => {
  it('keeps the chosen day of the month, else today, else the 1st', () => {
    expect(selectedDay('2026-12', '2026-12-09', '2026-11-30')).toBe('2026-12-09');
    expect(selectedDay('2026-11', '2026-12-09', '2026-11-30')).toBe('2026-11-30');
    expect(selectedDay('2027-01', undefined, '2026-11-30')).toBe('2027-01-01');
  });
});
