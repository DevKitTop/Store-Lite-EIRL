import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import FaqSection from '../FaqSection';

const QUESTIONS = [
  '¿Crear una cuenta en Store Lite tiene costo?',
  '¿Qué necesito para registrarme?',
  '¿Cuál es la diferencia entre Lite Pago y Lite Plus?',
  '¿Puedo recibir pagos online?',
  '¿Hay planes anuales?',
  '¿Necesito conocimientos técnicos?',
] as const;

describe('FaqSection — v3 native details accordion', () => {
  it('renders the #faq section with the template heading and lead', () => {
    const { container } = render(<FaqSection />);

    const section = container.querySelector('section[id="faq"]');
    expect(section).not.toBeNull();
    expect(section).toHaveAttribute('aria-labelledby', 'faq-title');
    expect(
      screen.getByRole('heading', { level: 2, name: /Preguntas frecuentes/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('¿Tienes dudas?')).toBeInTheDocument();
    expect(
      screen.getByText('Lo importante antes de crear tu cuenta y poner tu tienda en línea.'),
    ).toBeInTheDocument();
  });

  it('renders the six template questions as details summaries', () => {
    const { container } = render(<FaqSection />);

    const details = container.querySelectorAll('details');
    expect(details).toHaveLength(6);
    QUESTIONS.forEach((question) => expect(screen.getByText(question)).toBeInTheDocument());
  });

  it('opens the first item by default and keeps the rest closed', () => {
    const { container } = render(<FaqSection />);

    const details = Array.from(container.querySelectorAll('details'));
    expect(details[0]).toHaveAttribute('open');
    details.slice(1).forEach((detail) => expect(detail).not.toHaveAttribute('open'));
    expect(screen.getByText(/Puedes crear tu cuenta gratis/)).toBeInTheDocument();
  });

  it('closes the open item when another one is opened (single-open)', async () => {
    const user = userEvent.setup();
    const { container } = render(<FaqSection />);

    const details = Array.from(container.querySelectorAll('details'));
    await user.click(details[1].querySelector('summary') as HTMLElement);

    expect(details[1]).toHaveAttribute('open');
    expect(details[0]).not.toHaveAttribute('open');
  });

  it('keeps the verified business answers (B6/B8)', () => {
    render(<FaqSection />);

    expect(screen.getByText(/Puedes crear tu cuenta con Google o Facebook/)).toBeInTheDocument();
    expect(screen.getByText(/Lite Pago permite hasta 300 productos/)).toBeInTheDocument();
    expect(screen.getByText(/Conectamos tu tienda con Culqi/)).toBeInTheDocument();
    expect(screen.getByText(/el precio anual equivale a 10 meses/)).toBeInTheDocument();
    expect(screen.queryByText(/verificación del número de teléfono/)).not.toBeInTheDocument();
  });

  it('collapses an open item when its summary is clicked again', async () => {
    const user = userEvent.setup();
    const { container } = render(<FaqSection />);

    const first = container.querySelector('details') as HTMLDetailsElement;
    expect(first).toHaveAttribute('open');

    await user.click(first.querySelector('summary') as HTMLElement);

    expect(first).not.toHaveAttribute('open');
  });
});
