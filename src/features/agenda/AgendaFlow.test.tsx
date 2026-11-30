import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { formatLongDate, todayLocal } from '../../lib/dates';
import { makeDeadline, makeSubject } from '../../test/fixtures';
import { useAppStore } from '../../store/useAppStore';
import { resetStore } from '../../test/store';

function renderAgenda(path = '/agenda') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('agenda', () => {
  beforeEach(() => resetStore());

  it('creates a yearly birthday from the « Nouvel événement » button', () => {
    renderAgenda();
    fireEvent.click(screen.getByRole('button', { name: 'Nouvel événement' }));
    const dialog = screen.getByRole('dialog', { name: 'Nouvel événement' });
    fireEvent.change(within(dialog).getByLabelText('Titre'), { target: { value: 'Anniversaire de Léa' } });
    fireEvent.change(within(dialog).getByLabelText('Catégorie'), { target: { value: 'anniversaire' } });
    expect(within(dialog).getByLabelText('Répétition')).toHaveValue('yearly');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
    expect(useAppStore.getState().events).toMatchObject([
      { title: 'Anniversaire de Léa', category: 'anniversaire', recurrence: { freq: 'yearly' }, blocksRevision: false },
    ]);
    expect(screen.getByRole('button', { name: /Anniversaire de Léa/ })).toBeInTheDocument();
  });

  it('shows deadlines and events in the month and filters them', () => {
    const today = todayLocal();
    resetStore({
      subjects: [makeSubject()],
      deadlines: [makeDeadline({ date: today, title: 'DS histoire' })],
      events: [{ id: 'dentiste', title: 'Dentiste', date: today, start: '17:00', end: '18:00', category: 'rdv', blocksRevision: true }],
    });
    renderAgenda('/agenda?vue=mois');
    const grid = screen.getByRole('grid', { name: 'Mois' });
    expect(within(grid).getByRole('button', { name: 'DS histoire' })).toBeInTheDocument();
    expect(within(grid).getByRole('button', { name: '17:00–18:00 Dentiste' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Échéances', pressed: true }));
    expect(within(grid).queryByRole('button', { name: 'DS histoire' })).not.toBeInTheDocument();
    expect(within(grid).getByRole('button', { name: '17:00–18:00 Dentiste' })).toBeInTheDocument();
  });

  it('opens a day, edits an event and deletes it with undo', () => {
    const today = todayLocal();
    resetStore({ events: [{ id: 'cine', title: 'Ciné', date: today, category: 'sortie', blocksRevision: false }] });
    renderAgenda('/agenda?vue=mois');
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${formatLongDate(today)}, 1 élément`) }));
    const day = screen.getByRole('dialog');
    fireEvent.click(within(day).getByRole('button', { name: /Ciné/ }));

    const editor = screen.getByRole('dialog', { name: 'Ciné' });
    fireEvent.change(within(editor).getByLabelText('Titre'), { target: { value: 'Ciné avec Tom' } });
    fireEvent.click(within(editor).getByRole('button', { name: 'Enregistrer' }));
    expect(useAppStore.getState().events[0].title).toBe('Ciné avec Tom');

    fireEvent.click(screen.getByRole('button', { name: 'Ciné avec Tom' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }));
    expect(useAppStore.getState().events).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(useAppStore.getState().events).toHaveLength(1);
  });

  it('lists upcoming days in the list view', () => {
    const today = todayLocal();
    resetStore({ events: [{ id: 'cine', title: 'Ciné', date: today, category: 'sortie', blocksRevision: false }] });
    renderAgenda('/agenda?vue=liste');
    expect(screen.getByRole('region', { name: /^Aujourd’hui/ })).toHaveTextContent('Ciné');
  });
});

describe('calendar export', () => {
  beforeEach(() => resetStore());

  it('downloads a .ics file with the deadlines and events', async () => {
    const today = todayLocal();
    resetStore({
      subjects: [makeSubject()],
      deadlines: [makeDeadline({ date: today, title: 'DS histoire' })],
      events: [{ id: 'cine', title: 'Ciné', date: today, category: 'sortie', blocksRevision: false }],
    });
    let blob: Blob | undefined;
    URL.createObjectURL = (b: Blob | MediaSource) => {
      blob = b as Blob;
      return 'blob:test';
    };
    URL.revokeObjectURL = () => {};
    renderAgenda();
    fireEvent.click(screen.getByRole('button', { name: 'Exporter .ics' }));
    expect(await screen.findByText('Fichier calendrier prêt : 2 éléments')).toBeInTheDocument();
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blob!);
    });
    expect(text).toContain('SUMMARY:DS histoire');
    expect(text).toContain('SUMMARY:Ciné');
  });
});
