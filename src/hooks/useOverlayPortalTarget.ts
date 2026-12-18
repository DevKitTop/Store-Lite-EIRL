'use client';

import { useEffect, useReducer, useSyncExternalStore } from 'react';

export const STOREFRONT_OVERLAY_ROOT_ID = 'storefront-overlay-root';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * Resolves the portal target for overlays so storefront routes mount inside
 * `#storefront-overlay-root` (inheriting `[data-storefront-theme]` tokens) and
 * platform routes fall back to `document.body`.
 */
export function useOverlayPortalTarget(refreshKey?: unknown): HTMLElement | null {
  const isClient = useSyncExternalStore(emptySubscribe, getClientSnapshot, getServerSnapshot);
  const [, forceUpdate] = useReducer((count: number) => count + 1, 0);

  const target = isClient
    ? (document.getElementById(STOREFRONT_OVERLAY_ROOT_ID) ?? document.body)
    : null;

  useEffect(() => {
    const latest = document.getElementById(STOREFRONT_OVERLAY_ROOT_ID) ?? document.body;
    if (latest !== target) {
      forceUpdate();
    }
  }, [refreshKey, target]);

  return target;
}
