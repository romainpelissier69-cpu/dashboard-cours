import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it } from 'vitest';
import { FIRST_NAME_KEY, OPENING_KEY, readDevicePrefs, useDevicePrefs } from '../../lib/devicePrefs';
import { GreetingSettings } from './GreetingSettings';

beforeEach(() => {
  localStorage.clear();
  useDevicePrefs.setState(readDevicePrefs());
});

const show = (path = '/parametres') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <GreetingSettings />
    </MemoryRouter>,
  );

it('keeps the first name on this device: trimmed, 30 characters at most', () => {
  show('/parametres#prenom');
  const field = screen.getByRole('textbox', { name: 'Ton prénom' });
  expect(field).toHaveFocus();
  expect(field).toHaveAttribute('maxLength', '30');
  fireEvent.change(field, { target: { value: '  Camille   Rose ' } });
  fireEvent.blur(field);
  expect(field).toHaveValue('Camille Rose');
  expect(localStorage.getItem(FIRST_NAME_KEY)).toBe('Camille Rose');
  fireEvent.change(field, { target: { value: 'x'.repeat(40) } });
  expect(useDevicePrefs.getState().firstName).toHaveLength(30);
});

it('turns the opening animation off and on', () => {
  show();
  const toggle = screen.getByRole('switch', { name: /Animation d’ouverture/ });
  expect(toggle).toBeChecked();
  fireEvent.click(toggle);
  expect(localStorage.getItem(OPENING_KEY)).toBe('non');
  expect(readDevicePrefs().opening).toBe(false);
  fireEvent.click(toggle);
  expect(readDevicePrefs().opening).toBe(true);
});
