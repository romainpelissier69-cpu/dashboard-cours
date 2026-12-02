// « Cycle et suivi » (P2-M10): pure logic, checked against numbers worked out by hand. Fictitious data only.
import { describe, expect, it } from 'vitest';
import { makeCopy, makeGrade, makeScreenTime, makeSession, makeSleepLog, makeSubject } from '../../test/fixtures';
import { addDays } from '../../lib/dates';
import {
  averages,
  bedtimeFromNoon,
  compareByMedian,
  crossingLines,
  crossings,
  formatAverage,
  gradeItems,
  nightLabel,
  on20,
  parseDecimal,
  readGradeInput,
  screenStats,
  sleepStats,
  spread,
  wakeTimeFrom18,
} from './tracking';

describe('numbers typed by hand', () => {
  it('reads a French decimal, and nothing else', () => {
    expect(parseDecimal('14,5')).toBe(14.5);
    expect(parseDecimal(' 14.5 ')).toBe(14.5);
    expect(parseDecimal('20')).toBe(20);
    for (const bad of ['', 'abc', '-3', '14,5,2', '1e3', ',5']) expect(parseDecimal(bad), bad).toBeNull();
  });

  it('checks a grade: scale over 0, grade between 0 and the scale, coefficient over 0', () => {
    expect(readGradeInput({ value: '14,5', outOf: '20', coef: '2' })).toEqual({ ok: true, grade: { value: 14.5, outOf: 20 }, coef: 2 });
    expect(readGradeInput({ value: '0', outOf: '10', coef: '0,5' })).toEqual({ ok: true, grade: { value: 0, outOf: 10 }, coef: 0.5 });
    expect(readGradeInput({ value: '21', outOf: '20', coef: '1' })).toEqual({ ok: false, errors: { value: 'La note dépasse le barème (20).' } });
    expect(readGradeInput({ value: '5', outOf: '0', coef: '0' })).toMatchObject({ ok: false, errors: { outOf: expect.any(String), coef: expect.any(String) } });
    expect(readGradeInput({ value: 'quinze', outOf: '20', coef: '1' })).toMatchObject({ ok: false, errors: { value: expect.any(String) } });
  });
});

describe('averages (acceptance criterion: the average worked out by hand is the app’s)', () => {
  // Worked out by hand:
  // Histoire (coef 3): 14/20 ×1 → 14 ; 7,5/10 ×2 → 15 ; copy 12/20 ×1 → 12   ⇒ (14 + 30 + 12) / 4 = 14
  // Maths (coef 7):    30/40 ×1 → 15 ; 9/20 ×3 → 9                          ⇒ (15 + 27) / 4 = 10,5
  // Anglais (coef 2):  no grade ⇒ « — », left out of the general average
  // General: (14 × 3 + 10,5 × 7) / (3 + 7) = (42 + 73,5) / 10 = 11,55
  // Not counted: a practice exam graded 20/20, and a grade entered for the DS that already has its graded copy.
  const subjects = [
    makeSubject({ id: 'histoire', name: 'Histoire', coef: 3 }),
    makeSubject({ id: 'maths', name: 'Maths', coef: 7 }),
    makeSubject({ id: 'anglais', name: 'Anglais', coef: 2 }),
  ];
  const grades = [
    makeGrade({ id: 'h1', subjectId: 'histoire', grade: { value: 14, outOf: 20 }, coef: 1, date: '2026-11-03' }),
    makeGrade({ id: 'h2', subjectId: 'histoire', grade: { value: 7.5, outOf: 10 }, coef: 2, date: '2026-11-10' }),
    makeGrade({ id: 'm1', subjectId: 'maths', grade: { value: 30, outOf: 40 }, date: '2026-11-05' }),
    makeGrade({ id: 'm2', subjectId: 'maths', grade: { value: 9, outOf: 20 }, coef: 3, date: '2026-11-12' }),
    makeGrade({ id: 'doublon', subjectId: 'histoire', grade: { value: 18, outOf: 20 }, deadlineId: 'ds-1', date: '2026-11-24' }),
  ];
  const copies = [
    makeCopy({ id: 'copie-ds1', subjectId: 'histoire', title: 'DS n°1', grade: { value: 12, outOf: 20 }, deadlineId: 'ds-1', date: '2026-11-24' }),
    makeCopy({ id: 'entrainement', subjectId: 'maths', kind: 'entrainement', grade: { value: 20, outOf: 20 } }),
    makeCopy({ id: 'sans-note', subjectId: 'maths' }),
  ];
  const items = gradeItems({ grades, copies });

  it('takes the grades entered and the graded copies once, oldest first, and flags a duplicate', () => {
    expect(items.map((i) => [i.id, i.source])).toEqual([
      ['h1', 'grade'],
      ['m1', 'grade'],
      ['h2', 'grade'],
      ['m2', 'grade'],
      ['copie-ds1', 'copy'],
      ['doublon', 'grade'],
    ]);
    expect(items.find((i) => i.id === 'doublon')?.duplicateOf).toBe('DS n°1');
    expect(on20({ value: 7.5, outOf: 10 })).toBe(15);
  });

  it('gives 14 and 10,5 for the subjects, « — » without a grade, and 11,55 in general', () => {
    const result = averages(items, subjects);
    expect(result.bySubject).toEqual([
      { subjectId: 'histoire', average: 14, count: 3 },
      { subjectId: 'maths', average: 10.5, count: 2 },
      { subjectId: 'anglais', average: null, count: 0 },
    ]);
    expect(result.general).toBeCloseTo(11.55, 10);
    expect(formatAverage(result.general)).toBe('11,55');
    expect(formatAverage(null)).toBe('—');
  });

  it('has no general average at all without a grade (never 0)', () => {
    expect(averages([], subjects)).toEqual({ bySubject: subjects.map((s) => ({ subjectId: s.id, average: null, count: 0 })), general: null });
  });
});

describe('sleep', () => {
  it('words the night by its two days', () => {
    expect(nightLabel('2026-12-02')).toBe('Nuit du 1er au 2 déc.');
    expect(nightLabel('2026-12-01')).toBe('Nuit du 30 nov. au 1er déc.');
  });

  it('measures the regularity across midnight', () => {
    expect([bedtimeFromNoon('23:00'), bedtimeFromNoon('00:00'), bedtimeFromNoon('01:00')]).toEqual([660, 720, 780]);
    // 660, 720, 780: mean 720, deviations of 60, 0, 60 → √(7200 / 3) ≈ 49 minutes.
    expect(spread([660, 720, 780])).toBe(49);
    expect(spread([600, 700])).toBeNull();
    expect(wakeTimeFrom18('07:00')).toBe(780);
  });

  it('sums up the last 7 days, an unentered night stays unknown', () => {
    const logs = [
      makeSleepLog({ date: '2026-11-30', bedtime: '23:00', wakeTime: '07:00', quality: 4 }),
      makeSleepLog({ date: '2026-12-01', bedtime: '00:00', wakeTime: '07:00', quality: 2 }),
      makeSleepLog({ date: '2026-12-02', bedtime: '01:00', wakeTime: '07:00' }),
      makeSleepLog({ date: '2026-11-20' }), // Outside the 7 days.
    ];
    const stats = sleepStats(logs, '2026-12-02', 7);
    expect(stats.series.map((d) => d.minutes)).toEqual([null, null, null, null, 480, 420, 360]);
    expect(stats.nights).toBe(3);
    expect(stats.averageMin).toBe(420);
    expect(stats.bedtimeSpread).toBe(49);
    expect(stats.wakeSpread).toBe(0);
    expect(stats.averageQuality).toBe(3);
  });
});

describe('screen time', () => {
  it('averages the entered days only and counts the most used apps', () => {
    const logs = [
      makeScreenTime({ date: '2026-12-01', minutes: 120, topApp: 'Vidéos' }),
      makeScreenTime({ date: '2026-12-02', minutes: 200, topApp: 'vidéos' }),
      makeScreenTime({ date: '2026-11-30', minutes: 100, topApp: 'Messages' }),
    ];
    const stats = screenStats(logs, '2026-12-02', 7);
    expect(stats.days).toBe(3);
    expect(stats.averageMin).toBe(140);
    expect(stats.topApps).toEqual([{ name: 'Vidéos', days: 2 }, { name: 'Messages', days: 1 }]);
  });
});

describe('side by side', () => {
  it('compares the two sides of the median only with 7 pairs and 3 on each side', () => {
    const pairs = [6, 7, 8, 9, 10, 11, 12].map((x, i) => ({ x, y: (i + 1) * 10 }));
    expect(compareByMedian(pairs)).toEqual({ enough: true, pairs: 7, median: 9, low: { count: 4, meanY: 25 }, high: { count: 3, meanY: 60 } });
    expect(compareByMedian(pairs.slice(0, 6))).toEqual({ enough: false, reason: 'few', pairs: 6, needed: 7 });
    expect(compareByMedian(pairs.map((p) => ({ ...p, x: 8 })))).toMatchObject({ enough: false, reason: 'unbalanced' });
  });

  it('pairs a night with the time revised that day, and a screen time with the next night', () => {
    const start = '2026-11-20';
    const sleepLogs = [];
    const studySessions = [];
    const screenTimeLogs = [];
    for (let i = 0; i < 8; i += 1) {
      const date = addDays(start, i);
      // Nights of 6 h to 9 h 30 (bed from 00:30 to 21:00); a day without the timer (i = 7) is left out.
      sleepLogs.push(makeSleepLog({ date, bedtime: ['00:30', '00:00', '23:30', '23:00', '22:30', '22:00', '21:30', '21:00'][i], wakeTime: '06:30' }));
      if (i < 7) studySessions.push(makeSession({ id: `s${i}`, date, durationMin: 30 + i * 10 }));
      screenTimeLogs.push(makeScreenTime({ date: addDays(date, -1), minutes: 300 - i * 20 }));
    }
    const result = crossings({ sleepLogs, studySessions, screenTimeLogs, grades: [] });
    const sleepStudy = result.find((c) => c.id === 'sleep-study')!;
    // 7 days with both: nights 6 h … 9 h, median 7 h 30; time 30 … 90 min.
    expect(sleepStudy.comparison).toEqual({ enough: true, pairs: 7, median: 450, low: { count: 4, meanY: 45 }, high: { count: 3, meanY: 80 } });
    expect(crossingLines(sleepStudy)).toEqual([
      'Nuits les plus courtes (7 h 30 ou moins) : 45 min révisées en moyenne (4 jours).',
      'Nuits les plus longues (plus de 7 h 30) : 1 h 20 révisées en moyenne (3 jours).',
    ]);
    // Screen time of the evening before each night: 8 pairs.
    expect(result.find((c) => c.id === 'screen-sleep')!.comparison.pairs).toBe(8);
    const grades = result.find((c) => c.id === 'sleep-grades')!;
    expect(crossingLines(grades)).toEqual(['Pas assez de données : 0 notes avec la nuit d’avant saisie sur 7 nécessaires.']);
  });
});
