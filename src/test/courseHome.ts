import { act, screen } from '@testing-library/react';

/** « Focus cours » is loaded on demand: waits for it without any timer, so it also works with fake ones. */
export async function courseHomeShown(): Promise<HTMLElement> {
  await act(async () => {
    await import('../features/course/CourseHomePage');
  });
  return screen.getByRole('heading', { level: 1, name: 'Focus cours' });
}
