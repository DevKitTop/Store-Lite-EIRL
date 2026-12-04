import { MinimalistAnnouncementBar } from '@/app/[slug]/(app)/components/MinimalistAnnouncementBar';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const business = {
  name: 'EA Tech Solutions',
  description: 'Tecnología para todos',
  whatsappNumber: '51 999 999 999',
  city: 'Lima',
  distrito: 'Miraflores',
  provincia: 'Lima',
  storeType: 'service',
} as never;

describe('MinimalistAnnouncementBar', () => {
  it('renders the business name and type centered, with the location at the right', () => {
    render(<MinimalistAnnouncementBar business={business} />);

    expect(screen.getByText('EA Tech Solutions | Servicios')).toBeDefined();
    expect(screen.getByTestId('store-location').textContent).toBe('Miraflores, Lima');
    expect(screen.queryByText('Tecnología para todos')).toBeNull();
    expect(screen.queryByRole('link', { name: /Ver productos/ })).toBeNull();
  });

  it('uses the business address when location details are unavailable', () => {
    render(
      <MinimalistAnnouncementBar
        business={{
          ...business,
          city: null,
          distrito: null,
          provincia: null,
          address: 'Av. Lima 123',
        }}
      />,
    );

    expect(screen.getByTestId('store-location').textContent).toBe('Av. Lima 123');
  });

  it('links the WhatsApp number when available', () => {
    render(<MinimalistAnnouncementBar business={business} />);

    expect(screen.getByRole('link', { name: /Contactar por WhatsApp/ }).getAttribute('href')).toBe(
      'https://wa.me/51999999999',
    );
  });
});
