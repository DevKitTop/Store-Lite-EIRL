import { TemplatesSection } from '@/app/[slug]/(app)/settings/components/TemplatesSection';
import type { Entitlements, SettingsBusiness } from '@/app/[slug]/(app)/settings/constants';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

function createBusiness(
  storeType: string | null,
  preferences: Record<string, unknown> | null = null,
): SettingsBusiness {
  return { slug: 'mi-tienda', storeType, preferences } as unknown as SettingsBusiness;
}

function createEntitlements(canCustomizeStorefront: boolean): Entitlements {
  return { canCustomizeStorefront } as unknown as Entitlements;
}

function renderSection() {
  return render(
    <TemplatesSection
      business={createBusiness('Comercio')}
      entitlements={createEntitlements(true)}
      isOwner
      permissions={[]}
    />,
  );
}

describe('TemplatesSection', () => {
  beforeEach(() => {
    pushMock.mockClear();
  });

  it('orders templates by recommendation for the business sector', () => {
    renderSection();

    const names = screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent);

    expect(names).toEqual(['Equilibrado', 'Catálogo', 'Minimalista', 'Original']);
  });

  it('marks the top recommendation and shows each fit percentage', () => {
    renderSection();

    expect(screen.getAllByText('Recomendado')).toHaveLength(1);
    expect(screen.getByText('90%')).toBeInTheDocument();
    expect(screen.getByText('85%')).toBeInTheDocument();
    expect(screen.getByText('70%')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
  });

  it('shows the placeholder label on every template card', () => {
    renderSection();

    expect(screen.getByText('Hola Theme 1')).toBeInTheDocument();
    expect(screen.getByText('Hola Theme 2')).toBeInTheDocument();
    expect(screen.getByText('Hola Theme 3')).toBeInTheDocument();
    expect(screen.getByText('Diseño original')).toBeInTheDocument();
  });

  it('renders a preview image for every template card', () => {
    renderSection();

    expect(screen.getByTestId('template-preview-image-catalog')).toBeInTheDocument();
    expect(screen.getByTestId('template-preview-image-balanced')).toBeInTheDocument();
    expect(screen.getByTestId('template-preview-image-minimalist')).toBeInTheDocument();
    expect(screen.getByTestId('template-preview-image-default')).toBeInTheDocument();
  });

  it('navigates to the storefront preview with the selected template', () => {
    renderSection();

    fireEvent.click(screen.getAllByText('Seleccionar')[0]);

    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock.mock.calls[0][0]).toBe('/mi-tienda?previewTheme=balanced');
    expect(screen.getByText('Cargando...')).toBeInTheDocument();
  });

  it('does not render the old inline preview panel', () => {
    renderSection();

    expect(screen.queryByText('Vista previa')).not.toBeInTheDocument();
    expect(screen.queryByTestId('template-preview')).not.toBeInTheDocument();
  });

  it('marks the persisted template as applied', () => {
    render(
      <TemplatesSection
        business={createBusiness('Comercio', { storefrontTemplateId: 'balanced' })}
        entitlements={createEntitlements(true)}
        isOwner
        permissions={[]}
      />,
    );

    const appliedBadge = screen.getByLabelText('Plantilla Equilibrado aplicada');
    expect(appliedBadge).toHaveTextContent('Aplicado');
    expect(appliedBadge.closest('[data-testid="template-card-balanced"]')).not.toBeNull();
    expect(screen.getAllByText('Aplicado')).toHaveLength(1);
  });

  it('does not mark any template as applied without a persisted id', () => {
    renderSection();

    expect(screen.queryByLabelText(/aplicada$/)).not.toBeInTheDocument();
  });

  it('renders the upgrade notice when the plan has no storefront customization', () => {
    render(
      <TemplatesSection
        business={createBusiness('Comercio')}
        entitlements={createEntitlements(false)}
        isOwner
        permissions={[]}
      />,
    );

    expect(screen.getByText('Templates disponibles en planes pagos')).toBeInTheDocument();
    expect(screen.queryByText('Catálogo')).not.toBeInTheDocument();
  });
});
