import { DEFAULT_STOREFRONT_THEME, type StorefrontTheme } from '@/core/storefront';
import { buildStorefrontThemeVars } from '@/core/storefront/buildStorefrontThemeVars';
import { DEFAULT_STOREFRONT_FONT_AXES } from '@/core/storefront/storefrontFontAxes';
import {
  resolveStorefrontFontFamily,
  type StorefrontFontFamily,
} from '@/core/storefront/storefrontFontRegistry';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { StorefrontThemeEditor } from './StorefrontThemeEditor';

const { mockUpdateTheme, mockUpdateScheme, mockClearTheme } = vi.hoisted(() => ({
  mockUpdateTheme: vi.fn(),
  mockUpdateScheme: vi.fn(),
  mockClearTheme: vi.fn(),
}));

vi.mock('@app/[slug]/(app)/settings/actions', () => ({
  updateStorefrontTheme: mockUpdateTheme,
  updateStorefrontDefaultScheme: mockUpdateScheme,
  clearStorefrontTheme: mockClearTheme,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock('@/shared/components/ui/ThemeSettings', () => ({
  ThemeSettings: () => null,
}));

vi.mock('@app/[slug]/(app)/settings/hooks/useSettingsState', async () => {
  const React = await import('react');
  return {
    useSnackbarFeedback: () => {
      const [feedback, setFeedback] = React.useState({
        open: false,
        description: '',
        color: 'success' as 'success' | 'error',
        icon: 'check_circle',
      });
      return {
        feedback,
        showSuccess: (description: string) =>
          setFeedback({ open: true, description, color: 'success', icon: 'check_circle' }),
        showError: (description: string) =>
          setFeedback({ open: true, description, color: 'error', icon: 'error' }),
        close: () => setFeedback((prev) => ({ ...prev, open: false })),
      };
    },
  };
});

vi.mock('@app/[slug]/(app)/settings/constants', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    getSelectValue: (event: unknown) => (event as { target: { value: string } }).target.value,
  };
});

vi.mock('@/shared/components/ui', () => ({
  AlertSnackbar: ({
    open,
    description,
    autoCloseDuration,
    onClose,
  }: {
    open?: boolean;
    description: string;
    autoCloseDuration?: number;
    onClose?: () => void;
  }) => (
    <div data-testid="snackbar" data-auto-close={autoCloseDuration}>
      {open ? description : ''}
      {open && (
        <button type="button" aria-label="Cerrar aviso" onClick={onClose}>
          x
        </button>
      )}
    </div>
  ),
  Button: ({
    children,
    onClick,
    disabled,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Icon: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
  Select: ({
    label,
    value,
    options,
    onChange,
    disabled,
  }: {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onChange?: (event: React.ChangeEvent<HTMLSelectElement>) => void;
    disabled?: boolean;
  }) => (
    <label>
      {label}
      <select aria-label={label} value={value} disabled={disabled} onChange={onChange}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  ),
  Switch: ({
    selected,
    onInput,
    disabled,
    id,
  }: {
    selected?: boolean;
    onInput?: (event: React.FormEvent<HTMLInputElement>) => void;
    disabled?: boolean;
    id?: string;
  }) => (
    <input
      id={id}
      type="checkbox"
      checked={Boolean(selected)}
      disabled={disabled}
      onChange={onInput}
    />
  ),
  Slider: ({
    value,
    min,
    max,
    step,
    onInput,
    disabled,
    id,
    'aria-label': ariaLabel,
  }: {
    value?: number | string;
    min?: number | string;
    max?: number | string;
    step?: number | string;
    onInput?: (event: React.FormEvent<HTMLInputElement>) => void;
    disabled?: boolean;
    id?: string;
    'aria-label'?: string;
  }) => (
    <input
      id={id}
      type="range"
      aria-label={ariaLabel}
      value={value}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      onInput={onInput}
      readOnly
    />
  ),
}));

const business = { id: 'biz-1', slug: 'my-store', name: 'My Store' };
const entitlements = {
  canCustomizeStorefront: true,
  plan: 'lite_pago',
} as never;
const patternOverlay = {
  patternId: 'test-pattern',
  background: '#fff7ed',
  backgroundImage: 'radial-gradient(circle, #111111 1px, transparent 1px)',
  backgroundSize: '8px 8px',
};
const theme = {
  version: 2 as const,
  fontFamily: 'google-sans',
  fontAxes: { ...DEFAULT_STOREFRONT_FONT_AXES },
  light: {
    palette: { primary: '#111111', secondary: '#222222', accent: '#333333' },
    background: { type: 'solid' as const, colors: ['#ffffff'], cssOverlay: patternOverlay },
  },
  dark: {
    palette: { primary: '#444444', secondary: '#555555', accent: '#666666' },
    background: {
      type: 'gradient' as const,
      colors: ['#000000', '#111111'],
      gradientDirection: 135,
      cssOverlay: patternOverlay,
    },
  },
} satisfies StorefrontTheme;

function renderEditor(
  scheme: 'light' | 'dark' = 'light',
  initialStorefrontTheme: StorefrontTheme = theme,
  initialHasCustomTheme = true,
) {
  return render(
    <StorefrontThemeEditor
      business={business as never}
      entitlements={entitlements}
      initialStorefrontTheme={initialStorefrontTheme}
      initialHasCustomTheme={initialHasCustomTheme}
      initialScheme={scheme}
      isOwner
      permissions={[]}
    />,
  );
}

describe('StorefrontThemeEditor scheme semantics', () => {
  beforeEach(() => {
    mockUpdateTheme.mockResolvedValue({ success: true, storefrontTheme: theme });
    mockUpdateScheme.mockResolvedValue({ success: true });
    mockClearTheme.mockResolvedValue({ success: true });
  });

  test('default-scheme control is explicit and writes through its own action (T08)', async () => {
    renderEditor();

    const control = screen.getByLabelText('Esquema que verán tus visitantes');
    expect(control).toBeDefined();
    expect(screen.getByText(/No cambia el modo que usás para administrar/)).toBeDefined();

    fireEvent.change(control, { target: { value: 'dark' } });

    await waitFor(() => {
      expect(mockUpdateScheme).toHaveBeenCalledWith('biz-1', 'my-store', 'dark');
    });
    expect(mockUpdateTheme).not.toHaveBeenCalled();
  });

  test('saving the palette never forwards the editing tab (T07)', async () => {
    renderEditor('dark');

    const fontControl = screen.getByLabelText('Estilo de tipografía') as HTMLSelectElement;
    const alternative = Array.from(fontControl.querySelectorAll('option')).find(
      (option) => (option as HTMLOptionElement).value !== fontControl.value,
    );
    expect(alternative).toBeDefined();
    fireEvent.change(fontControl, { target: { value: (alternative as HTMLOptionElement).value } });

    fireEvent.click(screen.getByRole('button', { name: /Guardar apariencia pública/ }));

    await waitFor(() => {
      expect(mockUpdateTheme).toHaveBeenCalledTimes(1);
    });
    expect(mockUpdateTheme.mock.calls[0]).toHaveLength(3);
    expect(mockUpdateScheme).not.toHaveBeenCalled();
  });

  test('discard restores the saved snapshot and disables Save (T21)', () => {
    renderEditor();

    const save = screen.getByRole('button', {
      name: /Sin cambios pendientes|Guardar apariencia pública/,
    });
    expect(save).toHaveProperty('disabled', true);

    const fontControl = screen.getByLabelText('Estilo de tipografía') as HTMLSelectElement;
    const originalFont = fontControl.value;
    const alternative = Array.from(fontControl.querySelectorAll('option')).find(
      (option) => (option as HTMLOptionElement).value !== originalFont,
    );
    expect(alternative).toBeDefined();
    fireEvent.change(fontControl, { target: { value: (alternative as HTMLOptionElement).value } });

    expect(screen.getByRole('button', { name: /Guardar apariencia pública/ })).toHaveProperty(
      'disabled',
      false,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Descartar cambios' }));

    expect((screen.getByLabelText('Estilo de tipografía') as HTMLSelectElement).value).toBe(
      originalFont,
    );
    expect(screen.getByRole('button', { name: /Sin cambios pendientes/ })).toHaveProperty(
      'disabled',
      true,
    );
  });

  test('error feedback persists until dismissed and errors disable auto-close (T21)', async () => {
    mockUpdateTheme.mockResolvedValueOnce({
      success: false,
      error: 'No se pudo guardar la apariencia pública.',
    });
    renderEditor();

    const fontControl = screen.getByLabelText('Estilo de tipografía') as HTMLSelectElement;
    const alternative = Array.from(fontControl.querySelectorAll('option')).find(
      (option) => (option as HTMLOptionElement).value !== fontControl.value,
    );
    fireEvent.change(fontControl, { target: { value: (alternative as HTMLOptionElement).value } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar apariencia pública/ }));

    await waitFor(() => {
      expect(screen.getByText('No se pudo guardar la apariencia pública.')).toBeDefined();
    });
    expect(screen.getByTestId('snackbar')).toHaveProperty('dataset.autoClose', '0');

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
    expect(screen.queryByText('No se pudo guardar la apariencia pública.')).toBeNull();
  });

  test('font preview uses the same resolved value as the storefront (T18)', () => {
    renderEditor();

    const previewCard = screen.getByText('Vista previa').closest('div');
    expect(previewCard).not.toBeNull();

    const storeValue = buildStorefrontThemeVars(theme, 'light')['--storefront-font-family'];
    expect(previewCard?.style.fontFamily).toBe(storeValue);
    expect(previewCard?.style.fontFamily).toBe(resolveStorefrontFontFamily('google-sans'));
    expect(previewCard?.style.fontFamily).toContain('var(--font-google-sans-flex)');

    const fontControl = screen.getByLabelText('Estilo de tipografía') as HTMLSelectElement;
    fireEvent.change(fontControl, { target: { value: 'poppins' } });

    const nextFont = 'poppins' satisfies StorefrontFontFamily;
    expect(previewCard?.style.fontFamily).toBe(
      buildStorefrontThemeVars({ ...theme, fontFamily: nextFont }, 'light')[
        '--storefront-font-family'
      ],
    );
    expect(previewCard?.style.fontFamily).toBe(resolveStorefrontFontFamily(nextFont));
    expect(previewCard?.style.fontFamily).toContain('var(--font-storefront-poppins)');
    expect(previewCard?.style.fontFamily).not.toBe('Poppins');
  });

  test('every font option previews the shipped variable-based value in both schemes', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const rendered = renderEditor(scheme);
      const previewCard = screen.getByText('Vista previa').closest('div');
      expect(previewCard).not.toBeNull();
      const fontControl = screen.getByLabelText('Estilo de tipografía') as HTMLSelectElement;

      for (const value of ['google-sans', 'inter', 'roboto', 'poppins'] as StorefrontFontFamily[]) {
        fireEvent.change(fontControl, { target: { value } });
        const expected = buildStorefrontThemeVars({ ...theme, fontFamily: value }, scheme)[
          '--storefront-font-family'
        ];
        expect(previewCard?.style.fontFamily).toBe(expected);
        expect(expected).toContain('var(--');
        expect(previewCard?.style.fontFamily).not.toBe(value);
        expect(['Google Sans', 'Inter', 'Roboto', 'Poppins']).not.toContain(
          previewCard?.style.fontFamily,
        );
      }
      rendered.unmount();
    }
  });

  test('scheme tabs switch the edited palette without changing the visitor default (T26)', () => {
    renderEditor();

    const save = screen.getByRole('button', {
      name: /Sin cambios pendientes|Guardar apariencia pública/,
    });
    expect(save).toHaveProperty('disabled', true);
    expect((screen.getByLabelText('Color principal') as HTMLInputElement).value).toBe('#111111');

    const darkTab = screen.getByRole('button', { name: 'Oscuro' });
    expect(darkTab.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(darkTab);

    expect(screen.getByRole('button', { name: 'Oscuro' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect((screen.getByLabelText('Color principal') as HTMLInputElement).value).toBe('#444444');
    expect(
      (screen.getByLabelText('Esquema que verán tus visitantes') as HTMLSelectElement).value,
    ).toBe('light');
    expect(screen.getByRole('button', { name: /Sin cambios pendientes/ })).toHaveProperty(
      'disabled',
      true,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Claro' }));
    expect((screen.getByLabelText('Color principal') as HTMLInputElement).value).toBe('#111111');
  });

  test('randomize twice keeps font and background/pattern while changing only palettes (T26)', async () => {
    renderEditor();

    const randomize = screen.getByRole('button', { name: /Combinación aleatoria/ });
    fireEvent.click(randomize);
    fireEvent.click(randomize);

    const save = screen.getByRole('button', { name: /Guardar apariencia pública/ });
    expect(save).toHaveProperty('disabled', false);
    fireEvent.click(save);

    await waitFor(() => {
      expect(mockUpdateTheme).toHaveBeenCalledTimes(1);
    });
    const saved = mockUpdateTheme.mock.calls[0]?.[2] as StorefrontTheme;

    expect(saved.version).toBe(theme.version);
    expect(saved.fontFamily).toBe(theme.fontFamily);
    expect(saved.light.background?.type).toBe('solid');
    expect(saved.light.background?.colors).toEqual(['#ffffff']);
    expect(saved.light.background?.cssOverlay).toMatchObject(patternOverlay);
    expect(saved.dark.background?.type).toBe('gradient');
    expect(saved.dark.background?.colors).toEqual(['#000000', '#111111']);
    expect(saved.dark.background?.gradientDirection).toBe(135);
    expect(saved.dark.background?.cssOverlay).toMatchObject(patternOverlay);
    expect(saved.light.palette).not.toEqual(theme.light.palette);
    expect(saved.dark.palette).not.toEqual(theme.dark.palette);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Sin cambios pendientes/ })).toHaveProperty(
        'disabled',
        true,
      );
    });
  });

  test('defaults restore palettes without resetting font or background/pattern (T26)', async () => {
    renderEditor();

    fireEvent.click(screen.getByRole('button', { name: /Valores iniciales/ }));
    fireEvent.click(screen.getByRole('button', { name: /Guardar apariencia pública/ }));

    await waitFor(() => {
      expect(mockUpdateTheme).toHaveBeenCalledTimes(1);
    });
    const saved = mockUpdateTheme.mock.calls[0]?.[2] as StorefrontTheme;

    expect(saved.version).toBe(theme.version);
    expect(saved.fontFamily).toBe(theme.fontFamily);
    expect(saved.light.background?.type).toBe('solid');
    expect(saved.light.background?.colors).toEqual(['#ffffff']);
    expect(saved.light.background?.cssOverlay).toMatchObject(patternOverlay);
    expect(saved.dark.background?.type).toBe('gradient');
    expect(saved.dark.background?.colors).toEqual(['#000000', '#111111']);
    expect(saved.dark.background?.gradientDirection).toBe(135);
    expect(saved.dark.background?.cssOverlay).toMatchObject(patternOverlay);
    expect(saved.light.palette).toEqual(DEFAULT_STOREFRONT_THEME.light.palette);
    expect(saved.dark.palette).toEqual(DEFAULT_STOREFRONT_THEME.dark.palette);
  });

  test('contrast warning appears below AA and never blocks saving (T15)', () => {
    renderEditor();

    const primaryInput = screen.getByLabelText('Color principal') as HTMLInputElement;
    expect(screen.queryByText(/poco contraste/i)).toBeNull();

    fireEvent.change(primaryInput, { target: { value: '#777777' } });
    expect(screen.getByText(/poco contraste/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /Guardar apariencia pública/ })).toHaveProperty(
      'disabled',
      false,
    );

    fireEvent.change(primaryInput, { target: { value: '#767676' } });
    expect(screen.queryByText(/poco contraste/i)).toBeNull();
    expect(screen.getByRole('button', { name: /Guardar apariencia pública/ })).toHaveProperty(
      'disabled',
      false,
    );
  });
});

describe('StorefrontThemeEditor font axes controls', () => {
  beforeEach(() => {
    mockUpdateTheme.mockResolvedValue({ success: true, storefrontTheme: theme });
  });

  test('enables axis controls for Google Sans Flex and saves edited axes with the preview', async () => {
    renderEditor();

    expect(screen.getByText('Ejes variables')).toBeDefined();
    expect(
      screen.queryByText('Los ejes variables están disponibles solo con Google Sans Flex.'),
    ).toBeNull();

    const weight = screen.getByLabelText('Peso') as HTMLInputElement;
    expect(weight.disabled).toBe(false);
    expect(weight.value).toBe('400');

    fireEvent.input(weight, { target: { value: '700' } });

    expect((screen.getByLabelText('Peso') as HTMLInputElement).value).toBe('700');
    const previewCard = screen.getByText('Vista previa').closest('div');
    expect(previewCard?.style.fontWeight).toBe('700');

    fireEvent.click(screen.getByRole('button', { name: /Guardar apariencia pública/ }));
    await waitFor(() => {
      expect(mockUpdateTheme).toHaveBeenCalledTimes(1);
    });
    const saved = mockUpdateTheme.mock.calls[0]?.[2] as StorefrontTheme;
    expect(saved.fontAxes).toEqual({ ...DEFAULT_STOREFRONT_FONT_AXES, wght: 700 });
  });

  test('reset restores neutral axes in the preview and saved payload', async () => {
    renderEditor('light', {
      ...theme,
      fontAxes: { ...DEFAULT_STOREFRONT_FONT_AXES, wght: 700, wdth: 120 },
    });
    expect((screen.getByLabelText('Peso') as HTMLInputElement).value).toBe('700');

    fireEvent.click(screen.getByRole('button', { name: /Restablecer ejes/ }));

    const weight = screen.getByLabelText('Peso') as HTMLInputElement;
    const width = screen.getByLabelText('Ancho') as HTMLInputElement;
    expect(weight.value).toBe('400');
    expect(width.value).toBe('100');
    expect(screen.getByText('Vista previa').closest('div')?.style.fontWeight).toBe('400');

    fireEvent.click(screen.getByRole('button', { name: /Guardar apariencia pública/ }));
    await waitFor(() => {
      expect(mockUpdateTheme).toHaveBeenCalledTimes(1);
    });
    expect((mockUpdateTheme.mock.calls[0]?.[2] as StorefrontTheme).fontAxes).toEqual(
      DEFAULT_STOREFRONT_FONT_AXES,
    );
  });

  test('turning automatic optical sizing off seeds manual opsz and unlocks the slider', () => {
    renderEditor();

    const auto = screen.getByLabelText('Tamaño óptico automático') as HTMLInputElement;
    expect(auto.checked).toBe(true);
    expect((screen.getByLabelText('Tamaño óptico') as HTMLInputElement).disabled).toBe(true);

    fireEvent.click(auto);

    expect((screen.getByLabelText('Tamaño óptico automático') as HTMLInputElement).checked).toBe(
      false,
    );
    const opticalSlider = screen.getByLabelText('Tamaño óptico') as HTMLInputElement;
    expect(opticalSlider.disabled).toBe(false);
    expect(opticalSlider.value).toBe('14');
  });

  test('disables axes with an explanatory note when the font is not Google Sans', () => {
    renderEditor('light', { ...theme, fontFamily: 'poppins' });

    expect(
      screen.getByText('Los ejes variables están disponibles solo con Google Sans Flex.'),
    ).toBeDefined();
    expect((screen.getByLabelText('Peso') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText('Tamaño óptico automático') as HTMLInputElement).disabled).toBe(
      true,
    );
    expect(
      (screen.getByRole('button', { name: /Restablecer ejes/ }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.getByText('Vista previa').closest('div')?.style.fontWeight).toBe('');
  });

  test('disables axes when platform colors are active', () => {
    renderEditor('light', theme, false);

    expect((screen.getByLabelText('Peso') as HTMLInputElement).disabled).toBe(true);
    expect(
      (screen.getByRole('button', { name: /Restablecer ejes/ }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
