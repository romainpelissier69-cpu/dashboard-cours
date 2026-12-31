import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { courseHomeShown } from '../../test/courseHome';
import { addDays, formatWeekRange, startOfWeek, todayLocal } from '../../lib/dates';
import type { CalendarEvent } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { resetStore } from '../../test/store';

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

const today = todayLocal();
const monday = startOfWeek(today);
const tuesday = addDays(monday, 1);

describe('agenda week and day views', () => {
  beforeEach(() => resetStore());

  it('opens the week view from the old /semaine address', () => {
    renderAt('/semaine');
    expect(screen.getByRole('heading', { name: 'Agenda' })).toBeInTheDocument();
    expect(screen.getByText(`Semaine ${formatWeekRange(monday)}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Semaine', pressed: true })).toBeInTheDocument();
  });

  it('shows timed events in the grid and moves them with the keyboard', () => {
    const piano: CalendarEvent = { id: 'piano', title: 'Piano', date: tuesday, start: '17:00', end: '18:00', category: 'perso', blocksRevision: true };
    resetStore({ events: [piano] });
    renderAt('/agenda?vue=semaine');
    const column = screen.getByRole('region', { name: /^Mardi/ });
    const item = within(column).getByRole('button', { name: /^Piano, 17:00–18:00/ });
    fireEvent.keyDown(item, { key: 'ContextMenu' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Déplacer' }));
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(useAppStore.getState().events[0]).toMatchObject({ date: addDays(tuesday, 1), start: '17:15', end: '18:15' });
  });

  it('hides a category from the grid with the filters', () => {
    resetStore({
      events: [{ id: 'piano', title: 'Piano', date: tuesday, start: '17:00', end: '18:00', category: 'perso', blocksRevision: true }],
    });
    renderAt('/agenda?vue=semaine');
    fireEvent.click(screen.getByRole('button', { name: 'Perso', pressed: true }));
    expect(screen.queryByRole('button', { name: /^Piano/ })).not.toBeInTheDocument();
  });

  it('creates an event by clicking an empty spot', () => {
    renderAt('/agenda?vue=jour');
    fireEvent.click(screen.getByRole('region', { name: /^(Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche)/ }), { clientY: 480 });
    const dialog = screen.getByRole('dialog', { name: /^Ajouter le/ });
    expect(within(dialog).getByRole('radio', { name: /Événement/ })).toHaveAttribute('aria-checked', 'true');
    fireEvent.change(within(dialog).getByLabelText('Titre'), { target: { value: 'Ciné' } });
    expect(within(dialog).getByLabelText('Début')).toHaveValue('17:00');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
    expect(useAppStore.getState().events).toMatchObject([{ title: 'Ciné', date: today, start: '17:00', end: '18:00', blocksRevision: true }]);
  });
});

describe('bilan du soir', () => {
  beforeEach(() =>
    resetStore({ subjects: [{ id: 'maths', name: 'Maths', color: '#2563eb', coef: 7 }] }),
  );

  it('saves the journal of the day', () => {
    renderAt(`/agenda?vue=jour&date=${today}`);
    const review = screen.getByRole('region', { name: 'Bilan du soir' });
    fireEvent.change(within(review).getByLabelText('Ta journée'), { target: { value: 'DS de maths réussi.' } });
    fireEvent.click(within(review).getByRole('button', { name: 'Enregistrer la journée' }));
    expect(useAppStore.getState().journal).toEqual([{ id: `journal-${today}`, date: today, text: 'DS de maths réussi.' }]);
  });

  it('turns homework lines into homework events after a preview', () => {
    renderAt(`/agenda?vue=jour&date=${today}`);
    const review = screen.getByRole('region', { name: 'Bilan du soir' });
    fireEvent.change(within(review).getByLabelText(/Devoirs donnés/), {
      target: { value: 'Maths : exercices 12 p. 84 pour demain\nLire le roman' },
    });
    fireEvent.click(within(review).getByRole('button', { name: 'Analyser les devoirs' }));

    const preview = within(review).getByRole('region', { name: /Aperçu/ });
    expect(within(preview).getByLabelText('Devoir', { selector: '#review-' + today + '-title-0' })).toHaveValue('Exercices 12 p. 84');
    fireEvent.click(within(preview).getByRole('checkbox', { name: 'Garder le devoir 2' }));
    fireEvent.click(within(preview).getByRole('button', { name: 'Ajouter au calendrier (1)' }));

    expect(useAppStore.getState().events).toMatchObject([
      { title: 'Exercices 12 p. 84', category: 'devoir', subjectId: 'maths', date: addDays(today, 1), done: false },
    ]);
  });
});

describe('homework on the home screen', () => {
  it('lists homework due today and checks it off', async () => {
    resetStore({
      subjects: [{ id: 'maths', name: 'Maths', color: '#2563eb', coef: 7 }],
      events: [{ id: 'dm', title: 'DM 3', date: today, category: 'devoir', subjectId: 'maths', blocksRevision: false, done: false }],
    });
    renderAt('/cours');
    await courseHomeShown();
    const card = screen.getByRole('region', { name: 'Devoirs' });
    expect(within(card).getByText("À rendre aujourd’hui")).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('checkbox', { name: 'DM 3 (Maths) : fait' }));
    expect(useAppStore.getState().events[0].done).toBe(true);
  });
});
