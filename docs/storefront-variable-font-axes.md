# Storefront Variable Font Axes — Design

Status: implemented. Scope: the merchant's **public storefront**
only, through `StorefrontTheme` / `StorefrontThemeShell`. Platform, auth, settings,
dashboard, chat and storage routes are never affected.

## Objective

Let merchants tune the variable axes of the public storefront typeface from both
storefront editors (settings theme editor and in-storefront editor), see the
result live in the preview, and persist it with the existing storefront theme.

This builds on the already-applied Google Sans Flex replacement
(`app/fonts/google-sans-flex.woff2`, loaded in `app/layout.tsx`). Only the
storefront theme gains axis editing; the global shell remains unchanged.

## Font capability matrix (verified from the shipped binaries)

| `StorefrontTheme.fontFamily`                            | Real axes available                                                                  | Axis editor                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------- |
| `google-sans` (Google Sans Flex, 1.4 MB variable WOFF2) | `opsz 1–144`, `wdth 25–151`, `wght 1–1000`, `ROND 0–100`, `slnt -10–0`, `SPAC 0–100` | Enabled, all 6 axes        |
| `inter`                                                 | `wght 100–900` only                                                                  | Disabled, explanatory note |
| `roboto`                                                | Static (400/500/700)                                                                 | Disabled, explanatory note |
| `poppins`                                               | Static (400–700)                                                                     | Disabled, explanatory note |

- `app/layout.fonts.test.ts` already parses the WOFF2 `fvar` table and pins these
  ranges; no `GRAD` axis is present in the shipped font.
- Because only Google Sans Flex exposes the six axes, the axis panel is active
  only when `fontFamily === 'google-sans'`. Partial axes for Inter or synthetic
  axes for static fonts are out of scope.
- Switching away from Google Sans keeps the stored axis values (so switching
  back restores the look) but the renderer treats every non-Google-Sans font as
  neutral and emits no axis CSS. The UI disables the sliders and shows:
  `"Los ejes variables están disponibles solo con Google Sans Flex."`

## Data model

Extend `StorefrontTheme` in `src/core/storefront/storefrontTheme.ts` and add a
single axis registry module, e.g. `src/core/storefront/storefrontFontAxes.ts`.

```ts
export const STOREFRONT_FONT_AXIS_KEYS = ['wght', 'wdth', 'opsz', 'slnt', 'rond', 'spac'] as const;
export type StorefrontFontAxisKey = (typeof STOREFRONT_FONT_AXIS_KEYS)[number];

export interface StorefrontFontAxes {
  wght: number; // 1..1000, default 400   → font-weight
  wdth: number; // 25..151, default 100   → font-stretch: <n>%
  opsz: number | null; // 1..144, default null   → null = automatic optical sizing
  slnt: number; // -10..0, default 0      → font-style: normal | oblique <deg>deg
  rond: number; // 0..100, default 0      → OpenType tag 'ROND'
  spac: number; // 0..100, default 0      → OpenType tag 'SPAC'
}

export interface StorefrontTheme {
  version: 2;
  fontFamily: StorefrontFontFamily;
  fontAxes: StorefrontFontAxes; // required after normalization
  light: StorefrontColorConfig;
  dark: StorefrontColorConfig;
}
```

Defaults (neutral, so existing themes render identically):

```ts
export const DEFAULT_STOREFRONT_FONT_AXES: Readonly<StorefrontFontAxes> = Object.freeze({
  wght: 400,
  wdth: 100,
  opsz: null,
  slnt: 0,
  rond: 0,
  spac: 0,
});
```

JSON keys stay lowercase camelCase; the single axis registry maps them to
OpenType tags (`rond → 'ROND'`, `spac → 'SPAC'`, etc.) and to a CSS emitter, so
CSS formatting is never duplicated. Each lookup returns fresh copies; factories
(`createDefaultStorefrontTheme`, `createRandomStorefrontTheme`,
`createStorefrontThemeFromPalette`, `DEFAULT_STOREFRONT_THEME`) must not share a
nested `fontAxes` object.

## Persistence, validation and migration

- **Version stays `2`.** Adding `fontAxes` is additive; existing v2 preferences
  simply lack it and are filled with neutral defaults by
  `normalizeStorefrontTheme`. No database migration or version-3 branch is
  needed.
- `normalizeStorefrontTheme` runs `normalizeStorefrontFontAxes(input.fontAxes)` in
  both its v1-migration branch and its v2 branch. Normalization:
  - non-object or missing axis → default;
  - finite number inside the axis range → kept as-is;
  - wrong type, `NaN`, out-of-range or unknown key → dropped/fallback to default
    (same fail-safe style as `isHexColor` palette normalization);
  - `opsz` accepts `null` (automatic) or a bounded number;
  - the returned object contains exactly the six known keys.
- **Server boundary:** `storefrontThemePayloadSchema` in
  `src/core/storefront/actionInputSchemas.ts` keeps its non-empty and byte-cap
  checks and gains a nested validation for `fontAxes` when present: a strict
  object with all six keys, finite numbers within the ranges above, and
  `opsz` allowing `null`. A missing `fontAxes` (older cached client) remains
  valid and is defaulted by the normalizer; a present but malformed object makes
  the server action return the existing `INVALID_STOREFRONT_THEME_MESSAGE`. Access
  and entitlement checks in `updateStorefrontTheme` stay unchanged.
- `getStorefrontThemeFromPreferences`, `mergeStorefrontThemeIntoPreferences`,
  `hasCustomStorefrontTheme`, template presets and both save flows
  (`updateStorefrontTheme`, `StorefrontEditor.handleSave`) need no structural
  changes: they already pass through `normalizeStorefrontTheme`, and dirty
  tracking compares normalized themes, so axis changes are detected and saved
  with the whole theme.
- Presets keep their `fontFamily`; normalized presets receive default axes.
  Whether specific presets should ship non-default axes is deferred.

## CSS tokens and emission

### Emitted custom properties

For `fontFamily === 'google-sans'`, `buildStorefrontThemeVars` emits five
additional CSS custom properties alongside `--storefront-font-family` (all are
valid custom properties under the existing `isSafeCssDeclaration` allowlist):

| Axis                     | Custom property                        | Value                                                                        |
| ------------------------ | -------------------------------------- | ---------------------------------------------------------------------------- |
| `wght`                   | `--storefront-font-weight`             | `400` (number)                                                               |
| `wdth`                   | `--storefront-font-stretch`            | `100%`                                                                       |
| `slnt`                   | `--storefront-font-style`              | `normal`, or `oblique <abs(slnt)>deg`                                        |
| `opsz`                   | `--storefront-font-optical-sizing`     | `auto` when `null`, else `none`                                              |
| `opsz` + `rond` + `spac` | `--storefront-font-variation-settings` | `normal`, or a safe generated list such as `'opsz' 36, 'ROND' 20, 'SPAC' 10` |

Rules:

- `'opsz'` is added to `font-variation-settings` only when `opsz` is a number
  (manual optical size). `'ROND'`/`'SPAC'` are included when non-zero. With no
  active tags the value is `normal`, keeping the declaration explicit so live
  updates clear previous values.
- For non-Google-Sans fonts the five properties are omitted entirely and the
  fallbacks in CSS apply.
- Values come only from bounded numbers and constant tags; raw merchant strings
  never reach the axis declarations. `buildStorefrontThemeStyleTag` continues to
  filter declarations with `isSafeCssDeclaration` and pass every value through
  `sanitizeCssValue`, so no allowlist expansion is required. The existing
  button-font cascade in the style tag stays unchanged.
- `font-variation-settings` at the storefront shell contains **only**
  `'opsz'` (manual), `'ROND'` and `'SPAC'`. It must never contain `'wght'` or
  `'wdth'`, because a low-level variation setting at an ancestor overrides
  descendant high-level `font-weight` / `font-stretch` rules (buttons, headings,
  emphasis). High-level properties are preferred for standard axes.

### Where the properties are consumed

`StorefrontThemeShell` applies `buildStorefrontThemeVars(...)` as inline custom
properties on the public-route `.shell` wrapper (and skips theme vars entirely
on platform routes). Add the declaration mapping to
`StorefrontThemeShell.module.css` on `.shell`:

```css
font-weight: var(--storefront-font-weight, 400);
font-stretch: var(--storefront-font-stretch, 100%);
font-style: var(--storefront-font-style, normal);
font-optical-sizing: var(--storefront-font-optical-sizing, auto);
font-variation-settings: var(--storefront-font-variation-settings, normal);
```

- The wrapper already sets `font-family: var(--storefront-font-family)`;
  `.storefrontThemeRoot` and storefront overlays inherit from it, so SSR/page,
  client navigation and editor preview all use the same values.
- Because axis vars are emitted only when the public shell renders them, platform
  routes are untouched even when a saved theme contains custom axes.
- The high-level properties inherit like normal CSS: a component that declares
  its own `font-weight` or `font-stretch` keeps it. Components that set their own
  `font-variation-settings` (notably Material Symbols icons, which must stay
  icons) replace the inherited custom-axis list; this is an accepted limitation.

### Shared formatter for inline previews

Export one resolver from the axis module, returning both the custom-property map
and a React `CSSProperties` equivalent. The settings editor preview card and any
future inline preview use the same formatter instead of reading
`getFontFamilyCSS` plus axis values by hand:

```ts
buildStorefrontFontPreviewStyle(theme): CSSProperties
// google-sans: fontFamily + fontWeight, fontStretch, fontStyle,
//              fontOpticalSizing, fontVariationSettings
// other fonts: fontFamily only
```

## Editor UI

Create one shared client control component, e.g.
`app/[slug]/(app)/components/StorefrontFontAxesControls.tsx`, rendered by both
editors. Props: normalized theme, `disabled`, `onChange(fontAxes)`, and an id
prefix for labels. It uses the existing `Slider` wrapper (`src/shared/components/
ui/inputs/Slider.tsx`) with a numeric readout per axis, plus:

- `"Ejes variables"` section title;
- sliders for Peso (`wght`), Ancho (`wdth`), Inclinación (`slnt`), Redondez
  (`rond`), Espaciado (`spac`), and Tamaño óptico (`opsz`);
- a `"Tamaño óptico automático"` switch (`opsz: null` default) that disables the
  `opsz` slider and, when turned off, seeds a manual value (14);
- `"Restablecer ejes"` restoring `DEFAULT_STOREFRONT_FONT_AXES`;
- when the selected font is not Google Sans: controls disabled, neutral values
  retained, and the explanatory note above.

**Settings theme editor** (`app/[slug]/(app)/settings/components/StorefrontThemeEditor.tsx`):

- Render the panel below the existing `"Estilo de tipografía"` select, disabled
  when `usePlatformColors` is on or the font is not Google Sans (same disabled
  treatment as the font select).
- Updates call `setStorefrontTheme(prev => normalizeStorefrontTheme({ ...prev, fontAxes: ... }))`.
  The existing `"Guardar tema"` action persists the normalized theme; discard
  restores `savedTheme`, so axes automatically participate in dirty tracking.
- Replace the preview card's manual `fontFamily` style with
  `buildStorefrontFontPreviewStyle(storefrontTheme)` (when platform colors are
  active keep the current neutral/`inherit` preview).

**In-storefront editor** (`app/[slug]/(app)/components/StorefrontEditor.tsx`):

- Render the same controls inside the existing `"Tipografía"` section below the
  font grid.
- Updates call `updateTheme({ fontAxes: ... })`, which runs
  `normalizeStorefrontTheme`. `StorefrontThemeShell` recomputes `themeVars` from
  the draft theme, so the live storefront preview shows the axes immediately and
  `"Guardar cambios"` persists through the existing `updateStorefrontTheme`.
- No server action is called while dragging a slider.

## Tests and verification plan

New/updated automated coverage:

- `tests/unit/storefrontFontAxes.test.ts` (new): registry defaults/ranges,
  normalization of missing/invalid/out-of-range values, unknown-key dropping,
  deep-copy/immutability, neutral behavior for non-Google-Sans fonts, emitted
  custom-property values, and that `wght`/`wdth` never appear in
  `font-variation-settings`.
- `tests/unit/storefrontTheme.test.ts`: defaults, v1→v2 migration, v2 theme
  without `fontAxes` defaulting, invalid axis fallback, preference round-trip.
- `tests/unit/storefrontTemplatePresets.test.ts`: presets normalize with default
  axes and keep their configured font family.
- `tests/unit/buildStorefrontThemeStyleTag.test.ts`,
  `tests/unit/storefrontCssSafety.test.ts`,
  `tests/unit/storefrontFontApplication*.test.tsx`,
  `tests/unit/storefrontFontIsolation.test.ts`: new vars emitted safely, button
  cascade preserved, hostile/unknown values rejected/dropped.
- `storefrontThemePayloadSchema` tests (with existing action/schema tests):
  valid axes accepted, out-of-range/non-finite/unknown axis keys rejected,
  missing `fontAxes` accepted.
- `app/[slug]/(app)/settings/components/StorefrontThemeEditor.test.tsx` and
  `app/[slug]/(app)/components/StorefrontEditor.test.tsx`: controls enabled only
  for Google Sans, disabled states (`usePlatformColors`, other fonts), slider
  changes update preview inline style/payload, reset works, save action receives
  axes.
- CSS contract test reading `StorefrontThemeShell.module.css`: `.shell` consumes
  the five vars, no low-level `'wght'` is emitted.
- Verification commands: focused Vitest files, `pnpm type-check`, Prettier on
  touched files, and a browser/Playwright check of actual computed styles
  (`font-weight`, `font-stretch`, `font-style`, `font-variation-settings` and
  icon rendering). jsdom cannot verify real variable-font rendering, so unit
  tests pin emitted values while one browser check confirms glyph behavior.

## Limitations and non-goals

- Only Google Sans Flex supports all six axes; Inter exposes only `wght`, and
  Roboto/Poppins are static. No synthetic axes for other fonts.
- `GRAD` is not present in the shipped WOFF2 and is not offered.
- Axis editing affects the merchant's public storefront only; platform chrome,
  auth pages, dashboard/settings/chat/storage routes stay on the global Google
  Sans Flex setup.
- Material Symbols icons and intentional monospace (Roboto Mono / chat / ticket
  surfaces) remain exceptions.
- Components that hard-code their own `font-weight`/`font-stretch` or declare
  their own `font-variation-settings` keep those local choices; axes apply where
  CSS inheritance reaches.
- No new network, font or database dependency is introduced; the existing
  1.4 MB subset is already shipped.
