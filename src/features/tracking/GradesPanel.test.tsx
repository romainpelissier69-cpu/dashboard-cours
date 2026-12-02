// Notes of « Cycle et suivi » (P2-M10): typed with a French comma, checked, saved once, averages shown as an
// estimate, « — » for a subject without a grade, a copy's grade counted without typing it again.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyData } from '../../store/data';
import { useAppStore } from '../../store/useAppStore';
import { makeCopy, makeDeadline, makeSubject } from '../../test/fixtures';
import { DEFAULT_SETTINGS } from '../../lib/schemas';
import { TrackingPage } from './TrackingPage';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/suivi']}>
      <TrackingPage />
    </MemoryRouter>,
  );
}

describe('notes and averages', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState({
      ...createEmptyData(),
      subjects: [makeSubject({ id: 'histoire', name: 'Histoire', coef: 3 }), makeSubject({ id: 'anglais', name: 'Anglais', coef: 2, color: '#9bb8e8' })],
      deadlines: [makeDeadline({ id: 'ds-1', title: 'DS n°1', date: '2026-11-24' }), makeDeadline({ id: 'eval-1', title: 'QCM', type: 'evaluation', date: '2026-11-10' })],
      copies: [makeCopy({ id: 'copie-ds1', title: 'DS n°1', grade: { value: 12, outOf: 20 }, deadlineId: 'ds-1' })],
      settings: { ...DEFAULT_SETTINGS, cycleTracking: true },
      past: [],
    });
  });

  it('counts the copy’s grade without typing it again, and shows « — » for a subject without a grade', async () => {
    renderPage();
    expect(screen.getByRole('heading', { name: /Moyenne générale/ })).toHaveTextContent('estimation');
    const bars = screen.getByRole('list', { name: 'Moyenne estimée par matière, sur 20' });
    expect(within(bars).getByRole('listitem', { name: /Histoire, coef\. 3 : 1 note : 12/ })).toBeInTheDocument();
    expect(within(bars).getByRole('listitem', { name: /Anglais, coef\. 2 : pas de note : —/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ouvrir la copie DS n°1/ })).toHaveAttribute('href', '/copies/copie-ds1');
  });

  it('adds a grade typed with a comma, after refusing a grade over its scale', async () => {
    renderPage();
    fireEvent.click(screen.getAllByRole('button', { name: /Ajouter une note/ })[0]!);
    const dialog = screen.getByRole('alertdialog', { name: 'Ajouter une note' });
    fireEvent.change(within(dialog).getByLabelText('Matière'), { target: { value: 'anglais' } });
    fireEvent.change(within(dialog).getByLabelText('Note'), { target: { value: '12,5' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'sur 10' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('La note dépasse le barème (10).');
    expect(useAppStore.getState().grades).toEqual([]);

    fireEvent.change(within(dialog).getByLabelText('Note'), { target: { value: '7,5' } });
    fireEvent.change(within(dialog).getByLabelText('Coef.'), { target: { value: '0,5' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(useAppStore.getState().grades).toEqual([
      expect.objectContaining({ subjectId: 'anglais', grade: { value: 7.5, outOf: 10 }, coef: 0.5 }),
    ]);
    expect(screen.getByRole('listitem', { name: /Anglais, coef\. 2 : 1 note : 15/ })).toBeInTheDocument();
  });

  it('refuses to enter again the grade of a deadline that already has its graded copy', () => {
    renderPage();
    fireEvent.click(screen.getAllByRole('button', { name: /Ajouter une note/ })[0]!);
    const dialog = screen.getByRole('alertdialog', { name: 'Ajouter une note' });
    fireEvent.change(within(dialog).getByLabelText('Matière'), { target: { value: 'histoire' } });
    fireEvent.change(within(dialog).getByLabelText('Échéance (facultatif)'), { target: { value: 'ds-1' } });
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Cette échéance a déjà une note dans la copie « DS n°1 »');
    expect(within(dialog).getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
    // Another past deadline (an evaluation) is fine, and fills the date and the title.
    fireEvent.change(within(dialog).getByLabelText('Échéance (facultatif)'), { target: { value: 'eval-1' } });
    expect(within(dialog).queryByRole('alert')).toBeNull();
    expect(within(dialog).getByLabelText('Titre (facultatif)')).toHaveValue('QCM');
    expect(within(dialog).getByLabelText('Date')).toHaveValue('2026-11-10');
  });
});
