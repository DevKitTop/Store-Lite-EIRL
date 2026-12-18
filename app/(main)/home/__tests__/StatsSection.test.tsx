import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import StatsSection from '../StatsSection';

describe('StatsSection — traction stat cards', () => {
  it('renders the headline and the intro paragraph', () => {
    render(<StatsSection />);

    expect(
      screen.getByRole('heading', { level: 2, name: 'Todo lo que incluye' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Herramientas claras y límites definidos/)).toBeInTheDocument();
  });

  it('renders the four verified feature cards', () => {
    render(<StatsSection />);

    const stats = [
      { value: '300', label: 'Productos en Lite Pago' },
      { value: '600', label: 'Productos en Lite Plus' },
      { value: 'Gratis', label: 'Subdominio incluido' },
      { value: 'Culqi', label: 'Pagos integrados' },
    ];

    stats.forEach((stat) => {
      expect(screen.getByText(stat.value)).toBeInTheDocument();
      expect(screen.getByText(stat.label)).toBeInTheDocument();
    });
  });

  it('renders the growth note with the trending_up icon', () => {
    render(<StatsSection />);

    expect(screen.getByText('Una plataforma pensada para crecer contigo')).toBeInTheDocument();
    // Two trending_up icons: one in the heading, one in the note
    expect(screen.getAllByText('trending_up')).toHaveLength(2);
  });
});
