import { render, screen } from '@testing-library/react';

import AllIncludedSection from '../AllIncludedSection';

/**
 * Capability overview section imported from the animated template.
 * It must expose all eight capability cards, the template heading/copy and
 * an aria-labelled section so screen readers announce it as a landmark.
 */
describe('AllIncludedSection — template "Todo incluido"', () => {
  it('renders the template heading, eyebrow and lead', () => {
    render(<AllIncludedSection />);

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: /Lo que necesitas para vender, en un solo lugar/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Todo incluido')).toBeInTheDocument();
    expect(
      screen.getByText(
        /Sin juntar herramientas ni pagar de más: catálogo, pagos y pedidos conectados/i,
      ),
    ).toBeInTheDocument();
  });

  it('is a labelled landmark section with a stable id', () => {
    const { container } = render(<AllIncludedSection />);

    const section = container.querySelector('section');
    expect(section).toHaveAttribute('id', 'todo-incluido');
    expect(section).toHaveAttribute('aria-labelledby', 'todo-incluido-title');
  });

  it('renders all eight capability cards from the template', () => {
    render(<AllIncludedSection />);

    const titles = [
      'Stock y catálogo siempre al día',
      'Cobra con Yape, Plin y tarjeta',
      'Pedidos ordenados, paso a paso',
      'Boleta y factura electrónica automáticas',
      'Tus ventas, a la vista',
      'Chat en tiempo real',
      'Importa tu catálogo desde Excel',
      'Tu link, tu marca',
    ];

    for (const title of titles) {
      expect(screen.getByRole('heading', { level: 3, name: title })).toBeInTheDocument();
    }
  });

  it('renders the mini previews for stock, payments, orders and documents', () => {
    render(<AllIncludedSection />);

    expect(screen.getByText('Polo básico negro')).toBeInTheDocument();
    expect(screen.getByText('Agotado')).toBeInTheDocument();
    expect(screen.getAllByText('+ Reponer')).toHaveLength(2);
    expect(screen.getByText('Por pagar')).toBeInTheDocument();
    expect(screen.getByText('Finalizados')).toBeInTheDocument();
    expect(screen.getByText(/Boleta electrónica B001-000125/)).toBeInTheDocument();
    expect(screen.getByText('catalogo.xlsx')).toBeInTheDocument();
    expect(screen.getByText('tunegocio.storelite.app')).toBeInTheDocument();
  });
});
