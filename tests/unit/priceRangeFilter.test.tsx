import { PriceRangeFilter } from '@/app/(main)/home/components/PriceRangeFilter';
import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

describe('PriceRangeFilter value labels', () => {
  it('shows currency labels for both range handles and updates them while sliding', () => {
    const onChange = vi.fn();
    const { container } = render(
      <PriceRangeFilter
        minPrice={0}
        maxPrice={100}
        currentMin={20}
        currentMax={80}
        onChange={onChange}
      />,
    );
    const slider = container.querySelector('md-slider');
    const applyButton = container.querySelector('button');

    expect(slider).not.toBeNull();
    expect(applyButton).toBeDisabled();
    expect(slider?.hasAttribute('labeled')).toBe(true);
    expect(slider?.getAttribute('value-label-start')).toBe('S/ 20');
    expect(slider?.getAttribute('value-label-end')).toBe('S/ 80');

    if (!slider) {
      throw new Error('Expected price range slider');
    }

    Object.defineProperties(slider, {
      valueStart: { configurable: true, value: 35 },
      valueEnd: { configurable: true, value: 65 },
    });
    fireEvent.input(slider);

    expect(slider.getAttribute('value-label-start')).toBe('S/ 35');
    expect(slider.getAttribute('value-label-end')).toBe('S/ 65');
    expect(applyButton).toBeEnabled();

    fireEvent.click(applyButton!);
    expect(onChange).toHaveBeenCalledWith(35, 65);
  });

  it('marks the container as compact for narrow filter rails', () => {
    const { container } = render(
      <PriceRangeFilter
        minPrice={0}
        maxPrice={100}
        currentMin={0}
        currentMax={100}
        onChange={vi.fn()}
        variant="embedded"
        compact
      />,
    );

    expect(container.querySelector('[data-compact]')).not.toBeNull();
  });
});
