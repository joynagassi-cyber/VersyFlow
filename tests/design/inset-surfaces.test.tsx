import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { InsetGroup } from '@/components/ui/InsetGroup';

describe('inset surfaces', () => {
  it('keeps native semantics, children and consumer classes', () => {
    render(
      <InsetGroup role="group" aria-label="Rappels" className="custom">
        <button>Modifier</button>
      </InsetGroup>,
    );
    expect(screen.getByRole('group', { name: 'Rappels' })).toHaveClass(
      'inset-surface--group',
      'custom',
    );
    expect(screen.getByRole('button', { name: 'Modifier' })).toBeTruthy();
  });
  it('exposes a single panel material without injecting a scroll container', () => {
    const { container } = render(
      <InsetGroup variant="panel" id="main-content">
        Contenu
      </InsetGroup>,
    );
    expect(container.querySelectorAll('.inset-surface--panel')).toHaveLength(1);
    expect(container.querySelector('#main-content')).not.toHaveClass(
      'overflow-y-auto',
    );
  });
  it('defines the requested token contract and safe-area clearance centrally', () => {
    const css = readFileSync('src/styles/globals.css', 'utf8');
    for (const token of [
      'shell-bg',
      'panel-bg',
      'panel-border',
      'panel-radius',
      'panel-gap',
      'card-bg',
      'card-radius',
      'nav-active-bg',
    ])
      expect(css).toContain(`--${token}:`);
    expect(css).toContain('padding-bottom: var(--nav-clearance)');
    expect(css).toContain(
      'bottom: calc(var(--nav-bottom) + env(safe-area-inset-bottom, 0px))',
    );
  });
});
