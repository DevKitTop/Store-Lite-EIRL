import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from '../../app/[slug]/(app)/components/ThemeToggle';

describe('ThemeToggle', () => {
  describe('icon rendering', () => {
    it('renders sun icon when currentScheme is light', () => {
      const onToggle = vi.fn();
      render(<ThemeToggle currentScheme="light" onToggle={onToggle} />);

      const button = screen.getByRole('button');
      expect(button).toBeInTheDocument();

      // Sun SVG path: the sun icon uses a circle + rays path
      const svg = button.querySelector('svg');
      expect(svg).toBeInTheDocument();
      expect(svg?.innerHTML).toContain('circle');
    });

    it('renders moon icon when currentScheme is dark', () => {
      const onToggle = vi.fn();
      render(<ThemeToggle currentScheme="dark" onToggle={onToggle} />);

      const button = screen.getByRole('button');
      expect(button).toBeInTheDocument();

      // Moon SVG path: the moon icon uses a path (not a circle)
      const svg = button.querySelector('svg');
      expect(svg).toBeInTheDocument();
      expect(svg?.innerHTML).toContain('path');
    });
  });

  describe('aria-label', () => {
    it('has aria-label "Cambiar a modo oscuro" when light', () => {
      const onToggle = vi.fn();
      render(<ThemeToggle currentScheme="light" onToggle={onToggle} />);

      expect(screen.getByRole('button')).toHaveAttribute('aria-label', 'Cambiar a modo oscuro');
    });

    it('has aria-label "Cambiar a modo claro" when dark', () => {
      const onToggle = vi.fn();
      render(<ThemeToggle currentScheme="dark" onToggle={onToggle} />);

      expect(screen.getByRole('button')).toHaveAttribute('aria-label', 'Cambiar a modo claro');
    });
  });

  describe('interaction', () => {
    it('fires onToggle when clicked', () => {
      const onToggle = vi.fn();
      render(<ThemeToggle currentScheme="light" onToggle={onToggle} />);

      fireEvent.click(screen.getByRole('button'));
      expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('fires onToggle when Space key is pressed', () => {
      const onToggle = vi.fn();
      render(<ThemeToggle currentScheme="light" onToggle={onToggle} />);

      fireEvent.keyDown(screen.getByRole('button'), { key: ' ' });
      expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('fires onToggle when Enter key is pressed', () => {
      const onToggle = vi.fn();
      render(<ThemeToggle currentScheme="light" onToggle={onToggle} />);

      fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
      expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('does NOT fire onToggle for other keys', () => {
      const onToggle = vi.fn();
      render(<ThemeToggle currentScheme="light" onToggle={onToggle} />);

      fireEvent.keyDown(screen.getByRole('button'), { key: 'Escape' });
      expect(onToggle).not.toHaveBeenCalled();
    });
  });

  it('leaves fixed positioning to the dock instead of owning it in ThemeToggle.module.css', () => {
    const componentsDir = join(
      dirname(fileURLToPath(import.meta.url)),
      '..',
      '..',
      'app',
      '[slug]',
      '(app)',
      'components',
    );
    const toggleCss = readFileSync(join(componentsDir, 'ThemeToggle.module.css'), 'utf8');
    const dockCss = readFileSync(join(componentsDir, 'CustomerFloatingActions.module.css'), 'utf8');

    expect(toggleCss).not.toMatch(/position:\s*fixed/);
    expect(toggleCss).not.toContain('top: 24px');
    expect(toggleCss).not.toContain('right: 24px');
    expect(toggleCss).not.toMatch(/z-index:\s*150/);
    expect(toggleCss).not.toContain('width: 56px');

    expect(dockCss).toMatch(/position:\s*fixed/);
    expect(dockCss).toContain('top: 24px');
    expect(dockCss).toContain('right: 24px');
    expect(dockCss).toMatch(/z-index:\s*150/);
  });
});
