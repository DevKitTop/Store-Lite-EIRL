'use client';

import type {
  StorefrontColorScheme,
  StorefrontTemplateId,
  StorefrontTheme,
} from '@/core/storefront';
import {
  createDefaultStorefrontTheme,
  getStorefrontPageTemplateId,
  getStorefrontTemplateById,
  getStorefrontTemplatePreset,
  getStorefrontThemeTemplateId,
} from '@/core/storefront';
import { buildStorefrontThemeVars } from '@/core/storefront/buildStorefrontThemeVars';
import dynamic from 'next/dynamic';
import { usePathname, useSearchParams } from 'next/navigation';
import type { CSSProperties, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CustomerFloatingActions } from './CustomerFloatingActions';
import { resolveActiveScheme } from './schemeResolution';
import styles from './StorefrontThemeShell.module.css';
import { StorefrontThemeToggleContext } from './ThemeToggle';
import { useStorefrontViewerTheme } from './useStorefrontViewerTheme';

// The editor is mounted only for identities authorized by the server.
// Server actions also authorize every write; this gate hides the entry point.
const StorefrontEditor = dynamic(
  () => import('./StorefrontEditor').then((mod) => mod.StorefrontEditor),
  { ssr: false, loading: () => null },
);

const PUBLIC_EXACT_SEGMENTS = new Set([
  'devoluciones',
  'libro-reclamaciones',
  'terminos',
  'privacidad',
]);

interface StorefrontThemeShellProps {
  businessId: string;
  slug: string;
  storefrontTheme?: StorefrontTheme;
  /** Template applied by the seller; its preset wins over the saved theme. */
  persistedTemplateId?: StorefrontTemplateId;
  defaultScheme: 'light' | 'dark';
  canCustomizeStorefront: boolean;
  isAdminView: boolean;
  children: ReactNode;
}

/**
 * Subdomain rewrites mount the storefront at the root, so `usePathname()` does
 * not include the `/${slug}` prefix. Strip it when present and use the same
 * relative segments for both URL shapes.
 */
function getPublicRouteSegments(pathname: string, slug: string): string[] {
  const segments = pathname.split('/').filter(Boolean);
  return segments[0] === slug ? segments.slice(1) : segments;
}

function isPublicStorefrontRoute(pathname: string, slug: string): boolean {
  const relative = getPublicRouteSegments(pathname, slug);
  if (relative.length === 0) return true;
  return (
    relative[0] === 'product' || relative[0] === 'order' || PUBLIC_EXACT_SEGMENTS.has(relative[0])
  );
}

function getFloatingActionVisibility(
  activeTemplateId: StorefrontTemplateId | undefined,
  isStoreHome: boolean,
  isAdminView: boolean,
) {
  // The page composition follows the mapped id; the preset still uses the
  // seller-facing id so colors and fonts stay with the selected theme.
  const pageTemplateId = getStorefrontPageTemplateId(activeTemplateId);
  const isBalancedStoreHome = pageTemplateId === 'balanced' && isStoreHome;

  // The catalog navbar owns the customer theme control, so the floating dock
  // would duplicate it on the catalog home.
  const isCatalogStoreHome = pageTemplateId === 'catalog' && isStoreHome;

  return {
    showThemeToggle: !isAdminView && !isBalancedStoreHome && !isCatalogStoreHome,
    showCartButton:
      !isAdminView &&
      !isBalancedStoreHome &&
      !((pageTemplateId === 'catalog' || pageTemplateId === 'minimalist') && isStoreHome),
  };
}

/**
 * Single owner of the storefront's runtime theme. The server resolves the
 * saved theme and default scheme, then this client shell keeps the viewer
 * toggle, staff preview, CSS variables, background surface and editor entry
 * point in sync on every public storefront route.
 */
export function StorefrontThemeShell({
  businessId,
  slug,
  storefrontTheme,
  persistedTemplateId,
  defaultScheme,
  canCustomizeStorefront,
  isAdminView,
  children,
}: StorefrontThemeShellProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isPublicRoute = isPublicStorefrontRoute(pathname ?? '', slug);
  // Templates with an in-page header keep their customer controls out of the
  // floating dock on home and retain it on deeper public routes.
  const isStoreHome = getPublicRouteSegments(pathname ?? '', slug).length === 0;

  // A seller preview is URL-scoped and only honored for identities with
  // customization access. The persisted template applies to every visitor.
  const previewTemplateId = canCustomizeStorefront
    ? getStorefrontTemplateById(searchParams?.get('previewTheme'))?.id
    : undefined;
  const activeTemplateId = previewTemplateId ?? persistedTemplateId;
  const floatingActionVisibility = getFloatingActionVisibility(
    activeTemplateId,
    isStoreHome,
    isAdminView,
  );
  const templatePreset = getStorefrontTemplatePreset(
    getStorefrontThemeTemplateId(activeTemplateId),
  );
  // The seller's saved theme (tokenized colors/background) wins for every
  // template so the store keeps one brand color; the preset theme is only a
  // fallback for stores that never saved a custom theme.
  const effectiveStorefrontTheme = storefrontTheme ?? templatePreset?.theme;

  const { viewerTheme, setViewerTheme, handleViewerThemeToggle } = useStorefrontViewerTheme({
    slug,
    defaultScheme,
  });

  const baseTheme = useMemo(
    () => effectiveStorefrontTheme ?? createDefaultStorefrontTheme(),
    [effectiveStorefrontTheme],
  );
  const [editableTheme, setEditableTheme] = useState<StorefrontTheme>(baseTheme);
  const [previewScheme, setPreviewScheme] = useState<StorefrontColorScheme | undefined>(undefined);

  // A saved theme revalidated by the editor action replaces the local draft.
  useEffect(() => {
    setEditableTheme(baseTheme);
  }, [baseTheme]);

  // Staff preview schemes are intentionally per-browser, like the viewer
  // cookie, so a preview does not leak into another session.
  useEffect(() => {
    if (!canCustomizeStorefront) return;
    try {
      const stored = localStorage.getItem(`storefront-preview-scheme-${slug}`);
      if (stored === 'light' || stored === 'dark') {
        setPreviewScheme(stored);
      }
    } catch {
      // Safari private mode — no-op.
    }
  }, [canCustomizeStorefront, slug]);

  const activeScheme = useMemo(
    () => resolveActiveScheme(viewerTheme, previewScheme, defaultScheme),
    [viewerTheme, previewScheme, defaultScheme],
  );

  // Without a saved theme the store inherits the platform MD3 tokens. Vars are
  // emitted only for a saved theme, a staff preview scheme, or an editor draft.
  const hasThemePreview =
    effectiveStorefrontTheme !== undefined ||
    previewScheme !== undefined ||
    JSON.stringify(editableTheme) !== JSON.stringify(baseTheme);

  const themeVars = useMemo(
    () =>
      hasThemePreview
        ? (buildStorefrontThemeVars(editableTheme, activeScheme) as CSSProperties &
            Record<string, string>)
        : undefined,
    [hasThemePreview, editableTheme, activeScheme],
  );

  const handlePreviewSchemeChange = useCallback(
    (scheme: StorefrontColorScheme | undefined) => {
      setPreviewScheme(scheme);
      if (scheme) {
        setViewerTheme(scheme);
        try {
          localStorage.setItem(`storefront-preview-scheme-${slug}`, scheme);
        } catch {
          // Safari private mode — no-op.
        }
      }
    },
    [setViewerTheme, slug],
  );

  // Platform routes (dashboard, settings, chat, …) must not inherit storefront
  // variables or paint the merchant's store background.
  if (!isPublicRoute) {
    return <div style={{ display: 'contents' }}>{children}</div>;
  }

  return (
    <div
      data-storefront-theme=""
      data-editor-visible={canCustomizeStorefront ? '' : undefined}
      className={`${styles.shell} ${activeScheme}`}
      style={themeVars}
    >
      <StorefrontThemeToggleContext.Provider
        value={{ currentScheme: activeScheme, onToggle: handleViewerThemeToggle }}
      >
        {children}
        {/*
          Portal target for storefront overlays (e.g. the Balanced mobile filter
          drawer). It sits inside the theme shell so overlays inherit the
          seller's CSS variables, but outside `.storefrontThemeRoot` so they can
          paint above the storefront header and the app sidebar.
        */}
        <div id="storefront-overlay-root" style={{ display: 'contents' }} />
        <CustomerFloatingActions
          currentScheme={activeScheme}
          onToggle={handleViewerThemeToggle}
          showThemeToggle={floatingActionVisibility.showThemeToggle}
          showCartButton={floatingActionVisibility.showCartButton}
        />
      </StorefrontThemeToggleContext.Provider>
      {canCustomizeStorefront && (
        <StorefrontEditor
          business={{ id: businessId, slug }}
          storefrontTheme={editableTheme}
          onThemeChange={setEditableTheme}
          onPreviewSchemeChange={handlePreviewSchemeChange}
          detectedColorScheme={activeScheme}
          currentScheme={previewScheme}
          defaultScheme={defaultScheme}
          disabled={Boolean(activeTemplateId)}
        />
      )}
    </div>
  );
}
