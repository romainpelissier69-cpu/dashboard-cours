import { beforeEach, describe, expect, it } from 'vitest';
import { READER_RETURN_KEY, rememberReturn, takeReturn } from './readerReturn';

describe('return point of the full-screen reader', () => {
  beforeEach(() => sessionStorage.clear());

  it('gives the saved point back once, to the same page only', () => {
    rememberReturn({ path: '/matieres/histoire', scrollY: 820, focusId: 'open-chapter-ch-1' });
    expect(takeReturn('/matieres/maths')).toBeNull();
    expect(takeReturn('/matieres/histoire')).toEqual({ path: '/matieres/histoire', scrollY: 820, focusId: 'open-chapter-ch-1' });
    expect(takeReturn('/matieres/histoire')).toBeNull();
  });

  it('ignores a damaged value', () => {
    sessionStorage.setItem(READER_RETURN_KEY, '{oops');
    expect(takeReturn('/matieres/histoire')).toBeNull();
    sessionStorage.setItem(READER_RETURN_KEY, JSON.stringify({ path: '/matieres/histoire', scrollY: 'haut' }));
    expect(takeReturn('/matieres/histoire')).toBeNull();
  });
});
