import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AnimatedBars } from './AnimatedBars';
import { AnimatedNumber } from './AnimatedNumber';
import { AnimatedRing } from './AnimatedRing';
import { ProgressBar } from './ProgressBar';
import { installSpotlight } from './spotlight';

describe('AnimatedNumber', () => {
  it('gives screen readers the final value only', () => {
    render(<AnimatedNumber value={12} format={(n) => `${n} fiches`} />);
    expect(screen.getByText('12 fiches')).toHaveClass('sr-only');
  });
});

describe('AnimatedBars', () => {
  const week = [
    { label: 'Lun', title: 'Lundi', value: 60, valueLabel: '1 h' },
    { label: 'Mar', title: 'Mardi', value: 30, valueLabel: '30 min' },
    { label: 'Mer', title: 'Mercredi', value: 0, valueLabel: '0 min' },
  ];

  it('names the chart and each bar for keyboard and screen reader users', () => {
    render(<AnimatedBars data={week} label="Révision par jour" />);
    const chart = screen.getByRole('list', { name: 'Révision par jour' });
    const bars = screen.getAllByRole('listitem');
    expect(chart).toContainElement(bars[0]);
    expect(bars.map((bar) => bar.getAttribute('aria-label'))).toEqual(['Lundi : 1 h', 'Mardi : 30 min', 'Mercredi : 0 min']);
    expect(bars[0]).toHaveAttribute('tabindex', '0');
  });

  it('sizes the bars against the largest value or a given maximum (grades out of 20)', () => {
    const { container, rerender } = render(<AnimatedBars data={week} label="Semaine" />);
    const heights = () => Array.from(container.querySelectorAll<HTMLElement>('li [style*="height"]')).map((el) => el.style.height);
    expect(heights()).toContain('100%');
    expect(heights()).toContain('50%');

    rerender(<AnimatedBars data={[{ label: 'DS 1', value: 15 }]} max={20} label="Notes" />);
    expect(heights()).toContain('75%');
  });

  it('plays again when the replay key changes (the bars are mounted anew)', () => {
    const { rerender } = render(<AnimatedBars data={week} label="Semaine" replayKey={0} />);
    const before = screen.getAllByRole('listitem')[0];
    rerender(<AnimatedBars data={week} label="Semaine" replayKey={1} />);
    expect(screen.getAllByRole('listitem')[0]).not.toBe(before);
  });

  it('draws horizontal bars with their value', () => {
    render(<AnimatedBars data={week} label="Par matière" orientation="horizontal" />);
    expect(screen.getByRole('list', { name: 'Par matière' })).toHaveTextContent('30 min');
  });
});

describe('progress', () => {
  it('exposes the ring as an image with a description', () => {
    render(
      <AnimatedRing
        label="3 fiches maîtrisées sur 4"
        segments={[
          { value: 1, color: 'red', label: 'À revoir' },
          { value: 3, color: 'green', label: 'Maîtrisée' },
        ]}
      />,
    );
    expect(screen.getByRole('img', { name: '3 fiches maîtrisées sur 4' })).toBeInTheDocument();
  });

  it('reports a progress bar value as a percentage', () => {
    render(<ProgressBar value={0.426} label="Révisions faites" />);
    expect(screen.getByRole('progressbar', { name: 'Révisions faites' })).toHaveAttribute('aria-valuenow', '43');
  });
});

describe('installSpotlight', () => {
  it('does nothing without a precise pointer (touch screens, tests)', () => {
    const uninstall = installSpotlight(document);
    expect(() => uninstall()).not.toThrow();
  });
});
