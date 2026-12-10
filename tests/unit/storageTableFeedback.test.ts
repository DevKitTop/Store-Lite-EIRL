import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const client = () =>
  readFileSync(resolve(process.cwd(), 'src/features/storage/StorageClient.tsx'), 'utf8');
const chips = () =>
  readFileSync(resolve(process.cwd(), 'src/features/storage/components/ViewChips.tsx'), 'utf8');
const css = () => readFileSync(resolve(process.cwd(), 'src/features/storage/storage.css'), 'utf8');
const quickViews = () =>
  readFileSync(resolve(process.cwd(), 'src/features/storage/utils/quickViews.ts'), 'utf8');

describe('table feedback fixes', () => {
  it('places the view chips inside storage-content below the filters', () => {
    const source = client();
    const open = source.indexOf('<main className="storage-content"');
    const close = source.indexOf('</main>', open);
    const controls = source.indexOf('<TableControls', open);
    const views = source.indexOf('<ViewChips', open);

    expect(open).toBeGreaterThan(-1);
    expect(controls).toBeGreaterThan(open);
    expect(views).toBeGreaterThan(controls);
    expect(views).toBeLessThan(close);
  });

  it('counts published as Active and drafts as every non-Active product', () => {
    expect(quickViews()).toContain("p.status === 'Active'");
    expect(quickViews()).toContain("p.status !== 'Active'");
    expect(chips()).toContain('allProducts');
  });

  it('keeps a single border on the search input', () => {
    const source = css();
    const searchBox = source.slice(
      source.indexOf('.search-box {'),
      source.indexOf('}', source.indexOf('.search-box {')),
    );

    expect(searchBox).not.toContain('border: 1px solid');
    expect(searchBox).not.toContain('border-radius: 14px');
  });
});
