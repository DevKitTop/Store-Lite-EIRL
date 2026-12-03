import { MinimalistAnnouncementBar } from '@/app/[slug]/(app)/components/MinimalistAnnouncementBar';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const business = {
  name: 'EA Tech Solutions',
  description: 'Tecnología para todos',
  whatsappNumber: '51 999 999 999',
  city: 'Lima',
} as never;

describe('MinimalistAnnouncementBar', () => {
  it('renders the promotional message and the products link', () => {
    render(<MinimalistAnnouncementBar business={business} />);

    expect(screen.getByText('Tecnología para todos')).toBeDefined();
    expect(screen.getByRole('link', { name: /Ver productos/ }).getAttribute('href')).toBe(
      '#products-grid',
    );
  });

  it('links the WhatsApp number when available', () => {
    render(<MinimalistAnnouncementBar business={business} />);

    expect(screen.getByRole('link', { name: /Contactar por WhatsApp/ }).getAttribute('href')).toBe(
      'https://wa.me/51999999999',
    );
  });
});
