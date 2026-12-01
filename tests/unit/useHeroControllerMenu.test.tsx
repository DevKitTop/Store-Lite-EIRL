import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useHeroController } from '@/features/products/hooks/useHeroController';

vi.mock('@app/actions/business', () => ({
  addHeroImage: vi.fn(),
  deleteHeroImage: vi.fn(),
  removeBusinessCover: vi.fn(),
}));

describe('useHeroController menu anchoring', () => {
  it('anchors the owner menu to the clicked trigger before opening it', () => {
    const { result } = renderHook(() => useHeroController({ business: null }));

    const trigger = document.createElement('button');
    const menu = document.createElement('div') as HTMLElement & {
      anchorElement?: HTMLElement;
      open?: boolean;
    };

    (result.current.menuRef as React.MutableRefObject<HTMLElement | null>).current = menu;

    const event = {
      stopPropagation: vi.fn(),
      currentTarget: trigger,
    } as unknown as React.MouseEvent<HTMLElement>;

    act(() => {
      result.current.handleMenuClick(event);
    });

    expect(menu.anchorElement).toBe(trigger);
    expect(menu.open).toBe(true);
    expect(event.stopPropagation).toHaveBeenCalled();
  });
});
