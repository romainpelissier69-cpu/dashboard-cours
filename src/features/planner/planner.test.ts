import { describe, expect, it } from 'vitest';
import { isWeekendDate, weekdayOf } from '../../lib/dates';
import { DEFAULT_SETTINGS, type BusySlot, type RevisionTask, type Weekday } from '../../lib/schemas';
import { overlaps, toMinutes, type Interval } from '../../lib/time';
import { makeData, makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
import {
  activeAlerts,
  daySummary,
  deadlinesWithoutFiches,
  generatePlan,
  groupByDate,
  nextSession,
  passDuration,
  pinnedConflicts,
  planFingerprint,
  planPasses,
  type PlanInput,
} from './planner';

const TODAY = '2026-11-16'; // a Monday

function input(overrides: Partial<PlanInput> = {}): PlanInput {
  return {
    today: TODAY,
    deadlines: [],
    fiches: [],
    subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths', coef: 7 })],
    busySlots: [],
    manualBlocks: [],
    settings: DEFAULT_SETTINGS,
    existingTasks: [],
    ...overrides,
  };
}

function task(overrides: Partial<RevisionTask>): RevisionTask {
  return {
    id: 't',
    deadlineId: 'ds-1',
    ficheId: 'fiche-1',
    date: TODAY,
    start: '10:00',
    end: '10:45',
    pass: 1,
    done: false,
    ...overrides,
  };
}

const interval = (start: string, end: string): Interval => ({ start: toMinutes(start), end: toMinutes(end) });
const minutesOf = (t: RevisionTask) => toMinutes(t.end) - toMinutes(t.start);

describe('passDuration', () => {
  it('applies the status factor and the pass share, rounded to 5 min and bounded', () => {
    expect(passDuration('a_revoir', 1, DEFAULT_SETTINGS)).toBe(45);
    expect(passDuration('moyen', 1, DEFAULT_SETTINGS)).toBe(30);
    expect(passDuration('maitrise', 1, DEFAULT_SETTINGS)).toBe(20); // 15 -> min 20
    expect(passDuration('a_revoir', 2, DEFAULT_SETTINGS)).toBe(25); // 27 -> 25
    expect(passDuration('a_revoir', 3, DEFAULT_SETTINGS)).toBe(20); // 18 -> 20
    expect(passDuration('a_revoir', 1, { ...DEFAULT_SETTINGS, baseMinutesPerFiche: 60 })).toBe(45); // 90 -> max 45
  });
});

describe('planPasses', () => {
  const none = new Set<1 | 2 | 3>();

  it('targets J-7, J-3 and J-1', () => {
    expect(planPasses('2026-11-26', TODAY, none)).toEqual([
      { pass: 1, target: '2026-11-19' },
      { pass: 2, target: '2026-11-23' },
      { pass: 3, target: '2026-11-25' },
    ]);
  });

  it('keeps only the passes still possible when fewer than 7 days remain', () => {
    expect(planPasses('2026-11-21', TODAY, none)).toEqual([
      { pass: 1, target: '2026-11-18' },
      { pass: 2, target: '2026-11-20' },
    ]);
  });

  it('keeps one pass today when the deadline is tomorrow or today', () => {
    expect(planPasses('2026-11-17', TODAY, none)).toEqual([{ pass: 1, target: TODAY }]);
    expect(planPasses(TODAY, TODAY, none)).toEqual([{ pass: 1, target: TODAY }]);
  });

  it('skips passes already handled', () => {
    expect(planPasses('2026-11-26', TODAY, new Set([1]))).toEqual([
      { pass: 2, target: '2026-11-23' },
      { pass: 3, target: '2026-11-25' },
    ]);
    expect(planPasses('2026-11-26', TODAY, new Set([1, 2, 3]))).toEqual([]);
  });
});

describe('generatePlan', () => {
  it('places the three passes of a fiche on their target days', () => {
    const result = generatePlan(input({ deadlines: [makeDeadline({ date: '2026-11-26' })], fiches: [makeFiche()] }));
    expect(result.alerts).toEqual([]);
    expect(result.tasks).toEqual([
      task({ id: 'ds-1__fiche-1__p1', date: '2026-11-19', start: '07:30', end: '08:15', pass: 1 }),
      task({ id: 'ds-1__fiche-1__p2', date: '2026-11-23', start: '07:30', end: '07:55', pass: 2 }),
      task({ id: 'ds-1__fiche-1__p3', date: '2026-11-25', start: '07:30', end: '07:50', pass: 3 }),
    ]);
  });

  describe('on a realistic week', () => {
    const school: BusySlot[] = ([1, 2, 3, 4, 5] as Weekday[]).map((weekday) => ({
      id: `lycee-${weekday}`,
      weekday,
      start: '07:30',
      end: '18:00',
      kind: 'cours',
      label: 'Lycée',
    }));
    const realistic = input({
      busySlots: [
        ...school,
        { id: 'gym-1', weekday: 1, start: '18:15', end: '20:45', kind: 'sport', label: 'Gym' },
        { id: 'gym-3', weekday: 3, start: '16:45', end: '19:45', kind: 'sport', label: 'Gym' },
      ],
      manualBlocks: [{ id: 'sortie', date: '2026-11-21', start: '09:00', end: '12:00', label: 'Sortie' }],
      deadlines: [
        makeDeadline({ id: 'ds-hg', date: '2026-11-24', startTime: '13:45', durationMin: 110, weight: 2 }),
        makeDeadline({
          id: 'compo-maths',
          subjectId: 'maths',
          type: 'composition',
          date: '2026-11-28',
          startTime: '08:00',
          durationMin: 240,
          weight: 3,
        }),
      ],
      fiches: [
        ...(['a_revoir', 'moyen', 'maitrise', 'a_revoir'] as const).map((status, i) =>
          makeFiche({ id: `h${i + 1}`, status }),
        ),
        ...[1, 2, 3, 4, 5].map((i) => makeFiche({ id: `m${i}`, subjectId: 'maths' })),
      ],
    });
    const { tasks } = generatePlan(realistic);

    it('plans something for every fiche', () => {
      expect(tasks.length).toBeGreaterThan(9);
      expect(new Set(tasks.map((t) => t.ficheId)).size).toBe(9);
    });

    it('never overlaps another task, a busy slot, a one-off block or a deadline', () => {
      for (const t of tasks) {
        const own = interval(t.start, t.end);
        expect(own.start).toBeGreaterThanOrEqual(toMinutes(DEFAULT_SETTINGS.dayStart));
        expect(own.end).toBeLessThanOrEqual(toMinutes(DEFAULT_SETTINGS.dayEnd));
        const others = tasks.filter((o) => o !== t && o.date === t.date).map((o) => interval(o.start, o.end));
        const busy = realistic.busySlots.filter((s) => s.weekday === weekdayOf(t.date)).map((s) => interval(s.start, s.end));
        const blocks = realistic.manualBlocks.filter((b) => b.date === t.date).map((b) => interval(b.start, b.end));
        const exams = realistic.deadlines
          .filter((d) => d.date === t.date && d.startTime)
          .map((d) => ({ start: toMinutes(d.startTime!), end: toMinutes(d.startTime!) + (d.durationMin ?? 60) }));
        for (const other of [...others, ...busy, ...blocks, ...exams]) expect(overlaps(own, other)).toBe(false);
      }
    });

    it('respects the daily caps (weekday and weekend)', () => {
      const perDay = new Map<string, number>();
      for (const t of tasks) perDay.set(t.date, (perDay.get(t.date) ?? 0) + minutesOf(t));
      for (const [date, total] of perDay) {
        expect(total).toBeLessThanOrEqual(
          isWeekendDate(date) ? DEFAULT_SETTINGS.maxMinutesPerDayWeekend : DEFAULT_SETTINGS.maxMinutesPerDayWeek,
        );
      }
      const weekendMax = Math.max(...[...perDay].filter(([d]) => isWeekendDate(d)).map(([, m]) => m));
      expect(weekendMax).toBeGreaterThan(DEFAULT_SETTINGS.maxMinutesPerDayWeek);
    });

    it('never places a task on or after its deadline, nor in the past', () => {
      const dateOf = new Map(realistic.deadlines.map((d) => [d.id, d.date]));
      for (const t of tasks) {
        expect(t.date < dateOf.get(t.deadlineId)!).toBe(true);
        expect(t.date >= TODAY).toBe(true);
      }
    });

    it('keeps the passes of a fiche in order', () => {
      for (const fiche of realistic.fiches) {
        for (const deadline of realistic.deadlines) {
          const passes = tasks.filter((t) => t.ficheId === fiche.id && t.deadlineId === deadline.id);
          const ordered = [...passes].sort((a, b) => a.pass - b.pass);
          for (let i = 1; i < ordered.length; i++) {
            expect(`${ordered[i].date} ${ordered[i].start}` >= `${ordered[i - 1].date} ${ordered[i - 1].end}`).toBe(true);
          }
        }
      }
    });

    it('is deterministic, whatever the order of the input', () => {
      expect(generatePlan(realistic)).toEqual(generatePlan(realistic));
      const shuffled = {
        ...realistic,
        deadlines: [...realistic.deadlines].reverse(),
        fiches: [...realistic.fiches].reverse(),
        busySlots: [...realistic.busySlots].reverse(),
        subjects: [...realistic.subjects].reverse(),
      };
      expect(generatePlan(shuffled)).toEqual(generatePlan(realistic));
    });
  });

  it('raises an alert with the missing minutes when time runs out', () => {
    const fiches = Array.from({ length: 10 }, (_, i) => makeFiche({ id: `f${String(i).padStart(2, '0')}` }));
    const result = generatePlan(input({ deadlines: [makeDeadline({ id: 'ds-court', date: '2026-11-18' })], fiches }));
    // One 45-min pass per fiche, on Tuesday or Monday, 2 per day within the 120-min cap.
    expect(result.tasks).toHaveLength(4);
    expect(result.tasks.filter((t) => t.date === '2026-11-17')).toHaveLength(2);
    expect(result.tasks.filter((t) => t.date === TODAY)).toHaveLength(2);
    expect(result.alerts).toEqual([{ deadlineId: 'ds-court', missingMin: 6 * 45 }]);
  });

  it('gives the slots to the most important deadline first', () => {
    const result = generatePlan(
      input({
        settings: { ...DEFAULT_SETTINGS, maxMinutesPerDayWeek: 60 },
        deadlines: [
          makeDeadline({ id: 'a-minor', date: '2026-11-18', weight: 1 }),
          makeDeadline({ id: 'b-major', subjectId: 'maths', date: '2026-11-18', weight: 3 }),
        ],
        fiches: [makeFiche({ id: 'h' }), makeFiche({ id: 'm', subjectId: 'maths' })],
      }),
    );
    expect(result.tasks.map((t) => [t.deadlineId, t.date])).toEqual([
      ['a-minor', TODAY],
      ['b-major', '2026-11-17'],
    ]);
  });

  it('keeps done tasks and does not reuse their time', () => {
    const doneInAdvance = task({ id: 'custom', ficheId: 'fiche-2', date: '2026-11-19', start: '07:30', end: '08:15', done: true });
    const result = generatePlan(
      input({
        deadlines: [makeDeadline({ date: '2026-11-26' })],
        fiches: [makeFiche(), makeFiche({ id: 'fiche-2' })],
        existingTasks: [doneInAdvance],
      }),
    );
    expect(result.tasks).toContainEqual(doneInAdvance);
    expect(result.tasks.filter((t) => t.ficheId === 'fiche-2' && t.pass === 1)).toEqual([doneInAdvance]);
    expect(result.tasks.find((t) => t.id === 'ds-1__fiche-1__p1')).toMatchObject({ date: '2026-11-19', start: '08:15' });
  });

  it('keeps past tasks and recomputes future ones that are not done', () => {
    const missed = task({ id: 'missed', date: '2026-11-15', start: '18:00', end: '18:45' });
    const oddTime = task({ id: 'ds-1__fiche-1__p2', date: '2026-11-23', start: '21:00', end: '21:25', pass: 2 });
    const orphan = task({ id: 'orphan', deadlineId: 'deleted', date: '2026-11-20' });
    const result = generatePlan(
      input({ deadlines: [makeDeadline({ date: '2026-11-26' })], fiches: [makeFiche()], existingTasks: [missed, oddTime, orphan] }),
    );
    expect(result.tasks.map((t) => [t.id, t.date, t.start])).toEqual([
      ['missed', '2026-11-15', '18:00'],
      ['ds-1__fiche-1__p2', '2026-11-23', '07:30'],
      ['ds-1__fiche-1__p3', '2026-11-25', '07:30'],
    ]);
  });

  it('plans a single pass today when the deadline is tomorrow, after the current time', () => {
    const result = generatePlan(
      input({
        now: '18:02',
        deadlines: [makeDeadline({ date: '2026-11-17' })],
        fiches: [makeFiche(), makeFiche({ id: 'fiche-2', status: 'maitrise' })],
      }),
    );
    expect(result.tasks).toEqual([
      task({ id: 'ds-1__fiche-1__p1', date: TODAY, start: '18:05', end: '18:50' }),
      task({ id: 'ds-1__fiche-2__p1', ficheId: 'fiche-2', date: TODAY, start: '18:50', end: '19:10' }),
    ]);
    expect(result.alerts).toEqual([]);
  });

  it('only uses the time before an exam taking place today', () => {
    const deadline = makeDeadline({ date: TODAY, startTime: '14:00', durationMin: 60 });
    const morning = generatePlan(input({ now: '09:00', deadlines: [deadline], fiches: [makeFiche()] }));
    expect(morning.tasks).toEqual([task({ id: 'ds-1__fiche-1__p1', start: '09:00', end: '09:45' })]);

    const tooLate = generatePlan(input({ now: '13:30', deadlines: [deadline], fiches: [makeFiche()] }));
    expect(tooLate.tasks).toEqual([]);
    expect(tooLate.alerts).toEqual([{ deadlineId: 'ds-1', missingMin: 45 }]);
  });

  it('ignores an exam of today whose time has already passed', () => {
    const deadline = makeDeadline({ date: TODAY, startTime: '14:00', durationMin: 60 });
    const result = generatePlan(input({ now: '15:00', deadlines: [deadline], fiches: [makeFiche()] }));
    expect(result.tasks).toEqual([]);
    expect(result.alerts).toEqual([]);
  });

  it('crosses the new year (2026 has 53 weeks) and the switch to summer time', () => {
    const newYear = generatePlan(
      input({ today: '2026-12-26', deadlines: [makeDeadline({ date: '2027-01-04' })], fiches: [makeFiche()] }),
    );
    expect(newYear.tasks.map((t) => [t.pass, t.date])).toEqual([
      [1, '2026-12-28'],
      [2, '2027-01-01'],
      [3, '2027-01-03'],
    ]);

    const summerTime = generatePlan(
      input({ today: '2027-03-20', deadlines: [makeDeadline({ date: '2027-03-29' })], fiches: [makeFiche()] }),
    );
    expect(summerTime.tasks.map((t) => [t.pass, t.date, t.start])).toEqual([
      [1, '2027-03-22', '07:30'],
      [2, '2027-03-26', '07:30'],
      [3, '2027-03-28', '07:30'],
    ]);
  });

  it('spreads the passes of a fiche over different days when possible', () => {
    const fullDay = (date: string) => ({ id: date, date, start: '07:30', end: '21:30', label: 'Stage' });
    const result = generatePlan(
      input({
        deadlines: [makeDeadline({ date: '2026-11-26' })],
        fiches: [makeFiche()],
        manualBlocks: ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23'].map(fullDay),
      }),
    );
    // Pass 2 cannot be spread (days 20-23 are full) so it goes after pass 1, on the same day.
    expect(result.tasks.map((t) => [t.pass, t.date, t.start, t.end])).toEqual([
      [1, '2026-11-19', '07:30', '08:15'],
      [2, '2026-11-19', '08:15', '08:40'],
      [3, '2026-11-25', '07:30', '07:50'],
    ]);
  });

  it('only revises the fiches in the scope of the deadline', () => {
    const result = generatePlan(
      input({
        deadlines: [makeDeadline({ date: '2026-11-18', ficheIds: ['fiche-2'] })],
        fiches: [makeFiche(), makeFiche({ id: 'fiche-2' })],
      }),
    );
    expect(result.tasks.map((t) => t.ficheId)).toEqual(['fiche-2']);
  });

  it('does nothing for a deadline without fiche, and ignores past deadlines', () => {
    const noFiche = makeDeadline({ id: 'vide', subjectId: 'maths', date: '2026-11-20' });
    const past = makeDeadline({ id: 'passe', date: '2026-11-10' });
    const result = generatePlan(input({ deadlines: [noFiche, past], fiches: [makeFiche()] }));
    expect(result).toEqual({ tasks: [], alerts: [] });
    expect(deadlinesWithoutFiches([noFiche, past], [makeFiche()], TODAY).map((d) => d.id)).toEqual(['vide']);
  });
});

describe('groupByDate', () => {
  it('groups tasks per day with the total time', () => {
    const groups = groupByDate([
      task({ id: 'b', date: '2026-11-17', start: '18:00', end: '18:45' }),
      task({ id: 'a', date: TODAY, start: '20:00', end: '20:20' }),
      task({ id: 'c', date: '2026-11-17', start: '17:00', end: '17:30' }),
    ]);
    expect(groups.map((g) => [g.date, g.tasks.map((t) => t.id), g.minutes])).toEqual([
      [TODAY, ['a'], 20],
      ['2026-11-17', ['c', 'b'], 75],
    ]);
  });
});

describe('today helpers', () => {
  const tasks = [
    task({ id: 'b', start: '19:00', end: '19:20', done: true }),
    task({ id: 'a', start: '18:00', end: '18:45' }),
    task({ id: 'later', date: '2026-11-18', start: '17:00', end: '17:30' }),
    task({ id: 'done-tomorrow', date: '2026-11-17', done: true }),
    task({ id: 'yesterday', date: '2026-11-15' }),
  ];

  it('summarizes the sessions of a day', () => {
    const summary = daySummary(tasks, TODAY);
    expect(summary.tasks.map((t) => t.id)).toEqual(['a', 'b']);
    expect(summary).toMatchObject({ minutes: 65, doneMinutes: 20 });
    expect(daySummary(tasks, '2026-11-20')).toEqual({ tasks: [], minutes: 0, doneMinutes: 0 });
  });

  it('finds the next session not done', () => {
    expect(nextSession(tasks, TODAY)?.id).toBe('later');
    expect(nextSession(tasks, '2026-11-18')).toBeUndefined();
  });

  it('keeps only the alerts of upcoming deadlines', () => {
    const deadlines = [makeDeadline({ id: 'old', date: '2026-11-10' }), makeDeadline({ id: 'soon', date: '2026-11-20' })];
    const alerts = [
      { deadlineId: 'old', missingMin: 30 },
      { deadlineId: 'soon', missingMin: 45 },
      { deadlineId: 'deleted', missingMin: 20 },
    ];
    expect(activeAlerts(alerts, deadlines, TODAY)).toEqual([{ deadlineId: 'soon', missingMin: 45 }]);
  });
});

describe('planFingerprint', () => {
  const data = makeData({ subjects: [makeSubject()], fiches: [makeFiche()], deadlines: [makeDeadline()] });

  it('changes when the plan inputs change', () => {
    const base = planFingerprint(data);
    expect(planFingerprint({ ...data, fiches: [makeFiche({ status: 'maitrise' })] })).not.toBe(base);
    expect(planFingerprint({ ...data, deadlines: [makeDeadline({ date: '2026-12-06' })] })).not.toBe(base);
    expect(planFingerprint({ ...data, settings: { ...data.settings, maxMinutesPerDayWeek: 90 } })).not.toBe(base);
  });

  it('ignores what does not matter for the plan', () => {
    const base = planFingerprint(data);
    expect(planFingerprint({ ...data, fiches: [makeFiche({ contentMd: 'autre contenu' })] })).toBe(base);
    expect(planFingerprint({ ...data, settings: { ...data.settings, lastExportAt: '2026-11-18' } })).toBe(base);
  });
});

describe('pinned tasks and slot exceptions', () => {
  const deadline = makeDeadline({ id: 'ds-1', date: '2026-11-27', subjectId: 'histoire', ficheIds: [] });
  const fiche = makeFiche({ id: 'fiche-1', subjectId: 'histoire' });

  it('keeps a pinned task where it is when regenerating', () => {
    const pinned = task({ id: 'ds-1__fiche-1__p1', date: '2026-11-18', start: '06:00', end: '06:45', pinned: true });
    const result = generatePlan(input({ deadlines: [deadline], fiches: [fiche], existingTasks: [pinned] }));
    expect(result.tasks).toContainEqual(pinned);
    expect(result.tasks.filter((t) => t.pass === 1)).toHaveLength(1);
  });

  it('uses the time freed by a skipped occurrence', () => {
    const allDay: BusySlot = { id: 'stage', weekday: 1, start: '00:00', end: '23:59', kind: 'autre', label: 'Stage' };
    const urgent = makeDeadline({ id: 'ds-1', date: '2026-11-17', subjectId: 'histoire' });
    const blocked = generatePlan(input({ deadlines: [urgent], fiches: [fiche], busySlots: [allDay] }));
    expect(blocked.tasks.filter((t) => t.date === TODAY)).toEqual([]);

    const freed = generatePlan(
      input({
        deadlines: [urgent],
        fiches: [fiche],
        busySlots: [allDay],
        slotExceptions: [{ id: 'e', slotId: 'stage', date: TODAY, action: 'skip' }],
      }),
    );
    expect(freed.tasks.some((t) => t.date === TODAY)).toBe(true);
  });

  it('reports pinned tasks that collide or come after their deadline', () => {
    const gym: BusySlot = { id: 'gym', weekday: 3, start: '18:00', end: '20:00', kind: 'sport', label: 'Gym' };
    const data = makeData({
      deadlines: [deadline],
      fiches: [fiche],
      busySlots: [gym],
      revisionTasks: [
        task({ id: 'a', date: '2026-11-18', start: '18:30', end: '19:00', pinned: true }),
        task({ id: 'b', date: '2026-11-28', start: '10:00', end: '10:30', pinned: true }),
        task({ id: 'c', date: '2026-11-19', start: '10:00', end: '10:30', pinned: true }),
      ],
    });
    expect(pinnedConflicts(data, TODAY).map((c) => [c.task.id, c.reason])).toEqual([
      ['a', 'chevauche « Gym »'],
      ['b', 'après l’échéance « DS n°2 »'],
    ]);
  });

  it('changes the fingerprint when an exception is added', () => {
    const data = makeData({ busySlots: [{ id: 'gym', weekday: 3, start: '18:00', end: '20:00', kind: 'sport', label: 'Gym' }] });
    const withException = { ...data, slotExceptions: [{ id: 'e', slotId: 'gym', date: '2026-11-18', action: 'skip' as const }] };
    expect(planFingerprint(withException)).not.toBe(planFingerprint(data));
  });
});

describe('planner preferences (P2-M6)', () => {
  const withSettings = (patch: Partial<typeof DEFAULT_SETTINGS>, overrides: Partial<PlanInput> = {}) =>
    generatePlan(input({ settings: { ...DEFAULT_SETTINGS, ...patch }, ...overrides }));
  const tomorrowExam = { deadlines: [makeDeadline({ date: '2026-11-17' })] };
  const placed = (tasks: RevisionTask[]) => tasks.map((t) => [t.ficheId, t.date, t.start, t.end]);

  it('starts later on weekends', () => {
    const plan = withSettings({ dayStartWeekend: '10:00' }, { deadlines: [makeDeadline({ date: '2026-11-23' })], fiches: [makeFiche()] });
    // Pass 3 targets Sunday 22 (J-1): it starts at 10:00, not at the weekday start (07:30).
    expect(plan.tasks.map((t) => [t.pass, t.date, t.start])).toEqual([
      [1, '2026-11-16', '07:30'],
      [2, '2026-11-20', '07:30'],
      [3, '2026-11-22', '10:00'],
    ]);
    for (const task of plan.tasks.filter((t) => isWeekendDate(t.date))) expect(task.start >= '10:00').toBe(true);
  });

  it('keeps a break between two sessions', () => {
    const fiches = [makeFiche(), makeFiche({ id: 'fiche-2', status: 'maitrise' })];
    expect(placed(withSettings({}, { ...tomorrowExam, fiches, now: '18:02' }).tasks)).toEqual([
      ['fiche-1', TODAY, '18:05', '18:50'],
      ['fiche-2', TODAY, '18:50', '19:10'],
    ]);
    expect(placed(withSettings({ breakMin: 10 }, { ...tomorrowExam, fiches, now: '18:02' }).tasks)).toEqual([
      ['fiche-1', TODAY, '18:05', '18:50'],
      ['fiche-2', TODAY, '19:00', '19:20'],
    ]);
  });

  it('keeps free time after sport', () => {
    const busySlots: BusySlot[] = [{ id: 'gym', weekday: 1, start: '18:00', end: '19:00', kind: 'sport', label: 'Gym' }];
    const base = { ...tomorrowExam, fiches: [makeFiche()], busySlots, now: '18:30' };
    expect(withSettings({}, base).tasks[0]).toMatchObject({ start: '19:00' });
    expect(withSettings({ afterSportMin: 30 }, base).tasks[0]).toMatchObject({ start: '19:30' });
    // Other busy slots (lessons) get no extra time.
    const lesson = { ...base, busySlots: [{ ...busySlots[0], kind: 'cours' as const }] };
    expect(withSettings({ afterSportMin: 30 }, lesson).tasks[0]).toMatchObject({ start: '19:00' });
  });

  it('fills the preferred window first, then the rest of the day', () => {
    const fiches = [makeFiche(), makeFiche({ id: 'fiche-2' })];
    expect(placed(withSettings({ preferredWindow: { start: '17:00', end: '17:50' } }, { ...tomorrowExam, fiches }).tasks)).toEqual([
      ['fiche-2', TODAY, '07:30', '08:15'],
      ['fiche-1', TODAY, '17:00', '17:45'],
    ]);
  });

  describe('missed sessions', () => {
    const exam = makeDeadline({ date: '2026-11-20' });
    const missed = task({ id: 'ds-1__fiche-1__p1', date: '2026-11-13', start: '18:00', end: '18:45' });

    it('keeps them in the past by default', () => {
      const plan = withSettings({}, { deadlines: [exam], fiches: [makeFiche()], existingTasks: [missed] });
      expect(plan.tasks.map((t) => [t.pass, t.date])).toEqual([
        [1, '2026-11-13'],
        [2, '2026-11-17'],
        [3, '2026-11-19'],
      ]);
    });

    it('plans them again when the option is on', () => {
      const plan = withSettings({ replanMissed: true }, { deadlines: [exam], fiches: [makeFiche()], existingTasks: [missed] });
      // Nothing was revised yet: the full first pass comes back, on the next possible targets (J-3, J-1).
      expect(plan.tasks.map((t) => [t.id, t.date])).toEqual([
        ['ds-1__fiche-1__p1', '2026-11-17'],
        ['ds-1__fiche-1__p2', '2026-11-19'],
      ]);
    });

    it('leaves done, pinned, ongoing and past-deadline sessions alone', () => {
      const done = { ...missed, done: true };
      const pinned = { ...missed, pinned: true };
      for (const kept of [done, pinned]) {
        const plan = withSettings({ replanMissed: true }, { deadlines: [exam], fiches: [makeFiche()], existingTasks: [kept] });
        expect(plan.tasks[0]).toEqual(kept);
      }
      const ongoing = task({ id: 'ds-1__fiche-1__p1', date: TODAY, start: '10:00', end: '10:45' });
      const during = withSettings({ replanMissed: true }, { deadlines: [exam], fiches: [makeFiche()], existingTasks: [ongoing], now: '10:30' });
      expect(during.tasks).toContainEqual(ongoing);
      const after = withSettings({ replanMissed: true }, { deadlines: [exam], fiches: [makeFiche()], existingTasks: [ongoing], now: '11:00' });
      expect(after.tasks).not.toContainEqual(ongoing);

      const pastExam = makeDeadline({ date: '2026-11-14' });
      const history = withSettings({ replanMissed: true }, { deadlines: [pastExam], fiches: [makeFiche()], existingTasks: [missed] });
      expect(history.tasks).toEqual([missed]);
    });
  });

  it('changes the fingerprint only when a preference is used', () => {
    const data = makeData();
    expect(planFingerprint({ ...data, settings: { ...data.settings, replanMissed: false } })).toBe(planFingerprint(data));
    expect(planFingerprint({ ...data, settings: { ...data.settings, breakMin: 10 } })).not.toBe(planFingerprint(data));
  });
});
