import { BasicContactDialog } from '@/app/[slug]/(app)/components/BasicContactDialog';
import { STOREFRONT_OVERLAY_ROOT_ID } from '@/hooks/useOverlayPortalTarget';
import { AlertSnackbar } from '@/shared/components/ui/feedback/AlertSnackbar';
import { Dialog } from '@/shared/components/ui/surfaces/Dialog';
import type { PublicBusiness } from '@/types/business';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/storage/context/CartContext', () => ({
  useCart: () => ({ cartItems: [], totalPrice: 0 }),
}));

vi.mock('@/shared/components/ui/buttons/Button', () => ({
  Button: ({
    children,
    onClick,
    className,
  }: {
    children?: React.ReactNode;
    onClick?: () => void;
    className?: string;
  }) => (
    <button type="button" onClick={onClick} className={className}>
      {children}
    </button>
  ),
}));

vi.mock('@/shared/components/ui/data-display/Icon', () => ({
  Icon: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
}));

vi.mock('@/shared/components/ui/data-display', () => ({
  Icon: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
}));

const mockBusiness = {
  id: 'biz-1',
  slug: 'mi-tienda',
  name: 'Mi Tienda',
  whatsappNumber: '999888777',
  address: 'Av. Central 123',
} as PublicBusiness;

describe('Storefront overlay portal targeting', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('portals Dialog into #storefront-overlay-root when present and falls back to document.body', () => {
    const { unmount } = render(
      <Dialog open={true}>
        <div>Platform Dialog Content</div>
      </Dialog>,
    );

    const platformContent = screen.getByText('Platform Dialog Content');
    expect(platformContent.closest('md-dialog')?.parentElement).toBe(document.body);
    unmount();

    const overlayRoot = document.createElement('div');
    overlayRoot.id = STOREFRONT_OVERLAY_ROOT_ID;
    document.body.appendChild(overlayRoot);

    render(
      <Dialog open={true}>
        <div>Storefront Dialog Content</div>
      </Dialog>,
    );

    const storefrontContent = screen.getByText('Storefront Dialog Content');
    expect(overlayRoot.contains(storefrontContent)).toBe(true);
    expect(storefrontContent.closest('md-dialog')?.parentElement).toBe(overlayRoot);
  });

  it('portals AlertSnackbar into #storefront-overlay-root when present and falls back to document.body', () => {
    const { unmount } = render(<AlertSnackbar open={true} description="Platform Alert" />);

    expect(screen.getByText('Platform Alert').closest('.alert-snackbar')?.parentElement).toBe(
      document.body,
    );
    unmount();

    const overlayRoot = document.createElement('div');
    overlayRoot.id = STOREFRONT_OVERLAY_ROOT_ID;
    document.body.appendChild(overlayRoot);

    render(<AlertSnackbar open={true} description="Storefront Alert" />);

    const snackbar = screen.getByText('Storefront Alert').closest('.alert-snackbar');
    expect(snackbar?.parentElement).toBe(overlayRoot);
  });

  it('portals BasicContactDialog into #storefront-overlay-root when present', () => {
    const overlayRoot = document.createElement('div');
    overlayRoot.id = STOREFRONT_OVERLAY_ROOT_ID;
    document.body.appendChild(overlayRoot);

    render(<BasicContactDialog business={mockBusiness} isOpen={true} onClose={vi.fn()} />);

    const heading = screen.getByText('Información de Contacto');
    expect(overlayRoot.contains(heading)).toBe(true);
  });
});
