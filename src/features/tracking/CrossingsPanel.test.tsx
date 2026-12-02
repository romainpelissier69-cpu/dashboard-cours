// Side by side (P2-M10): « pas assez de données » under the threshold, plain observations above it, never a cause.
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyData } from '../../store/data';
import { useAppStore } from '../../store/useAppStore';
import { DEFAULT_SETTINGS } from '../../lib/schemas';
import { addDays } from '../../lib/dates';
import { makeSession, makeSleepLog, makeSubject } from '../../test/fixtures';
import { TrackingPage } from './TrackingPage';

function renderCrossings() {
  return render(
    <MemoryRouter initialEntries={['/suivi?onglet=croisements']}>
      <TrackingPage />
    </MemoryRouter>,
  );
}

describe('side by side', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState({ ...createEmptyData(), subjects: [makeSubject()], settings: { ...DEFAULT_SETTINGS, cycleTracking: true }, past: [] });
  });

  it('says « pas assez de données » for each comparison while there are too few days', () => {
    renderCrossings();
    expect(screen.getByText(/pas des causes/)).toBeInTheDocument();
    expect(screen.getAllByText(/^Pas assez de données/)).toHaveLength(5);
    expect(screen.getByRole('progressbar', { name: 'Sommeil et temps révisé : 0 sur 7' })).toBeInTheDocument();
  });

  it('compares the two halves once 7 days have both values', () => {
    const bedtimes = ['00:30', '00:00', '23:30', '23:00', '22:30', '22:00', '21:30'];
    useAppStore.setState({
      sleepLogs: bedtimes.map((bedtime, i) => makeSleepLog({ date: addDays('2026-11-20', i), bedtime, wakeTime: '06:30' })),
      studySessions: bedtimes.map((_, i) => makeSession({ id: `s${i}`, date: addDays('2026-11-20', i), durationMin: 30 + i * 10 })),
    });
    renderCrossings();
    const card = screen.getByRole('heading', { name: 'Sommeil et temps révisé' }).closest('section')!;
    expect(within(card).getByText('Nuits les plus courtes (7 h 30 ou moins) : 45 min révisées en moyenne (4 jours).')).toBeInTheDocument();
    expect(within(card).getByText('Nuits les plus longues (plus de 7 h 30) : 1 h 20 révisées en moyenne (3 jours).')).toBeInTheDocument();
    expect(screen.getAllByText(/^Pas assez de données/)).toHaveLength(4);
  });
});
