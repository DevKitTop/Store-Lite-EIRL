import ConsentBanner from '@/components/consent/ConsentBanner';
import MetaPixelProvider from '@/components/meta/MetaPixelProvider';
import { env } from '@/config/env';
import { AuthProvider } from '@/features/auth';
import { MaterialWebInit } from '@/lib/material-design/MaterialWebInit';
import { InlineScript } from '@/shared/components/InlineScript';
import { ThemeBoot } from '@/shared/components/ThemeBoot';
import { WebVitalsReporter } from '@/shared/components/WebVitalsReporter';
import { ThemeProvider } from '@/shared/context/ThemeContext';
import { CSPostHogProvider } from '@/shared/providers/PostHogProvider';
import { toSafeJsonLd } from '@/shared/utils/safeJsonLd';
import { buildSiteJsonLd, SITE_DESCRIPTION, SITE_NAME } from '@/shared/utils/siteJsonLd';
import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

// All fonts are self-hosted via next/font/local so builds never depend on
// network fetches from Google Fonts and CSS variables stay stable for the
// project-wide token files (theme-fonts.css, landing tokens).
const sora = localFont({
  src: './fonts/sora.woff2',
  display: 'swap',
  variable: '--font-sora',
  adjustFontFallback: false,
  fallback: ['system-ui', 'sans-serif'],
  weight: '100 800',
});

const inter = localFont({
  src: './fonts/inter.woff2',
  display: 'swap',
  variable: '--font-storefront-inter',
  adjustFontFallback: false,
  fallback: ['system-ui', 'sans-serif'],
  weight: '100 900',
});

const roboto = localFont({
  src: [
    { path: './fonts/roboto-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/roboto-500.woff2', weight: '500', style: 'normal' },
    { path: './fonts/roboto-700.woff2', weight: '700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-storefront-roboto',
});

const roboto_mono = localFont({
  src: './fonts/roboto-mono.woff2',
  display: 'swap',
  variable: '--font-roboto-mono',
  adjustFontFallback: false,
  fallback: ['ui-monospace', 'SFMono-Regular', 'monospace'],
  weight: '100 700',
});

const google_sans_flex = localFont({
  src: './fonts/google-sans-flex.woff2',
  display: 'swap',
  variable: '--font-google-sans-flex',
  adjustFontFallback: false,
  fallback: ['system-ui', 'sans-serif'],
  weight: '1 1000',
  style: 'oblique 0deg 10deg',
  declarations: [{ prop: 'font-stretch', value: '25% 151%' }],
});

const poppins = localFont({
  src: [
    { path: './fonts/poppins-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/poppins-500.woff2', weight: '500', style: 'normal' },
    { path: './fonts/poppins-600.woff2', weight: '600', style: 'normal' },
    { path: './fonts/poppins-700.woff2', weight: '700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-storefront-poppins',
});

// Site-level JSON-LD knowledge graph — built once, rendered on every page.
const siteJsonLd = buildSiteJsonLd(env.nextPublicAppUrl);

export const metadata: Metadata = {
  metadataBase: new URL(env.nextPublicAppUrl),
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'es_PE',
  },
  twitter: {
    card: 'summary_large_image',
  },
  applicationName: SITE_NAME,
  icons: {
    icon: '/img/icon.png',
    apple: '/img/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: 'default',
  },
};

// Matches app surface colors so the browser/PWA UI bar follows the active theme.
// Explicit user theme selection is applied client-side in ThemeProvider.
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6fafe' },
    { media: '(prefers-color-scheme: dark)', color: '#101417' },
  ],
};

import { headers } from 'next/headers';

/**
 * Runs while the browser parses `<head>`, before the first paint, so the stored
 * theme is applied without a flash of the wrong one.
 *
 * Kept as a string, not JSX, because it must reach the page verbatim: React
 * must never try to reconcile its contents.
 */
const THEME_BOOT_SCRIPT = `
  (function() {
    try {
      var storedTheme = localStorage.getItem('app-theme') || 'system';
      var storedScheme = localStorage.getItem('app-color-scheme') || 'default';
      var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      var resolvedTheme = storedTheme === 'system' ? (prefersDark ? 'dark' : 'light') : storedTheme;
      var suffix = storedScheme === 'medium' ? '-medium-contrast' : storedScheme === 'high' ? '-high-contrast' : '';
      document.documentElement.setAttribute('data-theme', resolvedTheme);
      document.documentElement.style.colorScheme = resolvedTheme;
    } catch (e) {}
  })();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headersList = await headers();
  const nonce = headersList.get('x-nonce') ?? undefined;

  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${sora.variable} ${inter.variable} ${roboto.variable} ${roboto_mono.variable} ${google_sans_flex.variable} ${poppins.variable}`}
    >
      <head>
        {/* FOUC prevention - runs before any styles */}
        <InlineScript nonce={nonce} html={THEME_BOOT_SCRIPT} />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:wght@400&display=block"
        />
        <ThemeBoot />
      </head>
      <body suppressHydrationWarning className="antialiased">
        {/* Site-level structured data: Organization + WebSite knowledge graph */}
        <script
          type="application/ld+json"
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: toSafeJsonLd(siteJsonLd) }}
        />
        <CSPostHogProvider>
          <ThemeProvider>
            <AuthProvider>
              <MaterialWebInit />
              <WebVitalsReporter />
              {children}
              <ConsentBanner />
              <MetaPixelProvider />
            </AuthProvider>
          </ThemeProvider>
        </CSPostHogProvider>
      </body>
    </html>
  );
}
