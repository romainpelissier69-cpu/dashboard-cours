import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Markdown } from './Markdown';

describe('formulas in a fiche', () => {
  it('lays out a fraction with KaTeX (with MathML for screen readers)', async () => {
    const { container, findByText } = render(<Markdown source={'La dérivée vaut $\\frac{1}{x}$.'} />);
    await findByText((_, element) => element?.tagName.toLowerCase() === 'mfrac');
    const formula = container.querySelector('[data-math="inline"]');
    expect(formula?.querySelector('.katex')).not.toBeNull();
    expect(formula?.querySelector('annotation')?.textContent).toBe('\\frac{1}{x}');
  });

  it('renders chemistry with \\ce and never trusts HTML commands', async () => {
    const { container, findAllByText } = render(
      <Markdown source={'$$\\ce{2H2 + O2 -> 2H2O}$$\n\n$\\href{javascript:alert(1)}{lien}$'} />,
    );
    await findAllByText((_, element) => element?.classList.contains('katex') ?? false);
    expect(container.querySelector('[data-math="display"] .katex-display')).not.toBeNull();
    expect(container.querySelector('a')).toBeNull();
  });
});
