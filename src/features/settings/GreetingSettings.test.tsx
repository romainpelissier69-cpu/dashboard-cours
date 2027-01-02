import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it } from 'vitest';
import { FIRST_NAME_KEY, NO_NAME_KEY, OPENING_KEY, readDevicePrefs, useDevicePrefs } from '../../lib/devicePrefs';
import { adoptDeviceName, setFirstName } from '../../store/firstName';
import { useAppStore } from '../../store/useAppStore';
import { resetStore } from '../../test/store';
import { GreetingSettings } from './GreetingSettings';

beforeEach(() => {
  resetStore();
  useDevicePrefs.setState(readDevicePrefs());
});

const name = () => useAppStore.getState().settings.firstName;

const show = (path = '/parametres') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <GreetingSettings />
    </MemoryRouter>,
  );

it('keeps the first name in the data: trimmed, 30 characters at most, and not a step to undo', () => {
  show('/parametres#prenom');
  const field = screen.getByRole('textbox', { name: 'Ton prénom' });
  expect(field).toHaveFocus();
  expect(field).toHaveAttribute('maxLength', '30');
  fireEvent.change(field, { target: { value: '  Camille   Rose ' } });
  fireEvent.blur(field);
  expect(field).toHaveValue('Camille Rose');
  expect(name()).toBe('Camille Rose');
  expect(useAppStore.getState().past).toHaveLength(0);
  fireEvent.change(field, { target: { value: 'x'.repeat(40) } });
  expect(name()).toHaveLength(30);
  fireEvent.change(field, { target: { value: '' } });
  expect('firstName' in useAppStore.getState().settings).toBe(false);
});

it('takes over the name V4.0 kept on the device, once, and never over a name already in the data', () => {
  localStorage.setItem(FIRST_NAME_KEY, ' Camille ');
  adoptDeviceName();
  expect(name()).toBe('Camille');
  expect(localStorage.getItem(FIRST_NAME_KEY)).toBeNull();
  localStorage.setItem(FIRST_NAME_KEY, 'Alex');
  adoptDeviceName();
  expect(name()).toBe('Camille');
});

it('keeps « Non merci » of V4.0 on the device', () => {
  setFirstName('');
  localStorage.setItem(FIRST_NAME_KEY, '');
  adoptDeviceName();
  expect(name()).toBeUndefined();
  expect(localStorage.getItem(NO_NAME_KEY)).toBe('oui');
  expect(useDevicePrefs.getState().noName).toBe(true);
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
