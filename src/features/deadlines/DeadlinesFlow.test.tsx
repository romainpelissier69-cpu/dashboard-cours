import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { addDays, todayLocal } from '../../lib/dates';
import { createEmptyData } from '../../store/data';
import { useAppStore } from '../../store/useAppStore';
import { makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';

function renderDeadlines() {
  render(
    <MemoryRouter initialEntries={['/echeances']}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('deadlines screen', () => {
  const today = todayLocal();

  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState(createEmptyData());
  });

  it('asks for a subject first', () => {
    renderDeadlines();
    expect(screen.getByText("Ajoute d’abord une matière")).toBeInTheDocument();
  });

  it('creates a deadline with a restricted scope', () => {
    useAppStore.setState({
      subjects: [makeSubject()],
      fiches: [makeFiche({ id: 'f1', title: 'Chine' }), makeFiche({ id: 'f2', title: 'Japon' })],
    });
    renderDeadlines();

    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle échéance/ })[0]);
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: 'DS Asie' } });
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: addDays(today, 5) } });
    fireEvent.change(screen.getByLabelText('Importance'), { target: { value: '3' } });
    fireEvent.click(screen.getByLabelText('Je choisis'));
    for (const box of screen.getAllByRole('checkbox', { checked: true })) fireEvent.click(box);
    fireEvent.click(screen.getByRole('button', { name: "Ajouter l’échéance" }));
    expect(screen.getByRole('alert')).toHaveTextContent('Coche au moins une fiche');

    fireEvent.click(screen.getByRole('checkbox', { name: /Japon/ }));
    fireEvent.click(screen.getByRole('button', { name: "Ajouter l’échéance" }));

    const card = screen.getByRole('article', { name: /DS Asie, J-5/ });
    expect(within(card).getByText('Périmètre : 1 fiche sur 2')).toBeInTheDocument();
    expect(within(card).getByText('Très importante')).toBeInTheDocument();
    expect(useAppStore.getState().deadlines).toMatchObject([{ title: 'DS Asie', weight: 3, ficheIds: ['f2'] }]);
  });

  it('creates an evaluation (P2-M20): « Normale » importance by default, never changed on an existing deadline', () => {
    useAppStore.setState({
      subjects: [makeSubject()],
      fiches: [makeFiche({ id: 'f1', title: 'Chine' }), makeFiche({ id: 'f2', title: 'Japon' })],
    });
    renderDeadlines();

    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle échéance/ })[0]);
    expect(screen.getByLabelText('Importance')).toHaveValue('2');
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: 'QCM Japon' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'evaluation' } });
    expect(screen.getByLabelText('Importance')).toHaveValue('1');
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: addDays(today, 2) } });
    fireEvent.click(screen.getByLabelText('Choisir les fiches'));
    fireEvent.click(screen.getByRole('checkbox', { name: /Japon/ }));
    fireEvent.click(screen.getByRole('button', { name: "Ajouter l’échéance" }));

    const card = screen.getByRole('article', { name: /QCM Japon, J-2/ });
    expect(within(card).getByText('Évaluation')).toBeInTheDocument();
    expect(within(card).queryByText(/importante/i)).not.toBeInTheDocument();
    expect(useAppStore.getState().deadlines).toMatchObject([{ title: 'QCM Japon', type: 'evaluation', weight: 1, ficheIds: ['f2'] }]);
  });

  it('keeps the importance chosen by hand, and that of an existing deadline, when the type changes', () => {
    useAppStore.setState({
      subjects: [makeSubject()],
      deadlines: [makeDeadline({ id: 'qcm', title: 'QCM Chimie', type: 'autre', weight: 2, date: addDays(today, 3) })],
    });
    renderDeadlines();
    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle échéance/ })[0]);
    fireEvent.change(screen.getByLabelText('Importance'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'evaluation' } });
    expect(screen.getByLabelText('Importance')).toHaveValue('3');
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    // An old « autre » QCM is turned into an evaluation by hand: its importance stays as it was.
    fireEvent.click(screen.getByRole('button', { name: 'Modifier QCM Chimie' }));
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'evaluation' } });
    expect(screen.getByLabelText('Importance')).toHaveValue('2');
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(useAppStore.getState().deadlines).toMatchObject([{ id: 'qcm', type: 'evaluation', weight: 2 }]);
  });

  it('lists upcoming deadlines soonest first and hides past ones by default', () => {
    useAppStore.setState({
      subjects: [makeSubject()],
      deadlines: [
        makeDeadline({ id: 'late', title: 'Bac blanc', date: addDays(today, 30) }),
        makeDeadline({ id: 'soon', title: 'Oral', date: addDays(today, 1) }),
        makeDeadline({ id: 'old', title: 'Vieux DS', date: addDays(today, -3) }),
      ],
    });
    renderDeadlines();

    const upcoming = within(screen.getByRole('list', { name: 'Échéances à venir' })).getAllByRole('article');
    expect(upcoming.map((a) => a.getAttribute('aria-label'))).toEqual(['Oral, Demain', 'Bac blanc, J-30']);
    expect(screen.queryByText('Vieux DS')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Échéances passées \(1\)/ }));
    expect(screen.getByText('Vieux DS')).toBeInTheDocument();
  });

  it('edits a deadline', () => {
    useAppStore.setState({ subjects: [makeSubject()], deadlines: [makeDeadline({ date: addDays(today, 10) })] });
    renderDeadlines();

    fireEvent.click(screen.getByRole('button', { name: 'Modifier DS n°2' }));
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: 'DS n°3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(screen.getByRole('article', { name: /DS n°3, J-10/ })).toBeInTheDocument();
  });

  it('gives the compositions their own background', () => {
    useAppStore.setState({
      subjects: [makeSubject()],
      deadlines: [
        makeDeadline({ id: 'ds', title: 'DS 1', date: addDays(today, 3) }),
        makeDeadline({ id: 'compo', title: 'Composition 2', type: 'composition', date: addDays(today, 9) }),
      ],
    });
    renderDeadlines();
    expect(screen.getByRole('article', { name: /Composition 2/ })).toHaveClass('bg-accent/60', 'border-accent-strong/30');
    expect(screen.getByRole('article', { name: /DS 1/ })).not.toHaveClass('bg-accent/60');
  });
});
