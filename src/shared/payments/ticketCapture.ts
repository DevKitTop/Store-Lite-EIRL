/**
 * ticketCapture.ts
 *
 * Renders a receipt DOM node to a PNG blob in the browser.
 *
 * The blob is posted to the API, which is the only writer of the private
 * receipt bucket. The browser never talks to storage directly: receipts hold
 * buyer PII and must not be uploadable with the anonymous key.
 */

import { toPng } from 'html-to-image';
import type { RefObject } from 'react';

/** Fonts and images can paint after React commits; give them a beat. */
const DEFAULT_WAIT_MS = 800;

export interface TicketCaptureOptions {
  waitMs?: number;
}

/**
 * Decodes a data URL into a Blob without `fetch`.
 *
 * `fetch('data:...')` is subject to the page CSP (`connect-src`) and is blocked
 * when `data:` is not allowed there. Decoding locally avoids that coupling and
 * works in every browser that can read the captured data URL.
 */
function dataUrlToBlob(dataUrl: string): Blob {
  const commaIndex = dataUrl.indexOf(',');
  if (commaIndex === -1) {
    throw new Error('No se pudo generar el ticket');
  }

  const header = dataUrl.slice(0, commaIndex);
  const payload = dataUrl.slice(commaIndex + 1);
  const mimeMatch = header.match(/^data:([^;]+)/i);
  if (!mimeMatch) {
    throw new Error('No se pudo generar el ticket');
  }

  const mimeType = mimeMatch[1];

  if (!/;base64/i.test(header)) {
    return new Blob([decodeURIComponent(payload)], { type: mimeType });
  }

  let binary: string;
  try {
    binary = atob(payload);
  } catch {
    throw new Error('No se pudo generar el ticket');
  }

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  return new Blob([bytes], { type: mimeType });
}

/**
 * Captures a DOM ref as a PNG blob.
 *
 * @param ref - React ref to the DOM element to capture
 * @param options - Optional rendering delay override
 */
export async function captureTicketPng(
  ref: RefObject<HTMLDivElement | null>,
  options: TicketCaptureOptions = {},
): Promise<Blob> {
  if (!ref.current) {
    throw new Error('No se pudo generar el ticket');
  }

  await new Promise((resolve) => setTimeout(resolve, options.waitMs ?? DEFAULT_WAIT_MS));

  const dataUrl = await toPng(ref.current, {
    cacheBust: true,
    backgroundColor: '#ffffff',
    pixelRatio: 2,
    skipFonts: true,
    quality: 0.95,
  });

  if (!dataUrl) {
    throw new Error('No se pudo generar el ticket');
  }

  return dataUrlToBlob(dataUrl);
}
