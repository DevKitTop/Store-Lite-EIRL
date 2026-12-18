import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const __dirname = dirname(fileURLToPath(import.meta.url));
const componentsDir = join(__dirname, '..', '..', 'app', '[slug]', '(app)', 'components');

describe('customer chat icon fonts', () => {
  it.each(['FloatingChatFab.module.css', 'ChatDialog.module.css'])(
    '%s uses the loaded Material Symbols Rounded font',
    (file) => {
      // Fixed repository fixtures; the path is derived from the test file location only.
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      const css = readFileSync(join(componentsDir, file), 'utf-8');

      expect(css).not.toMatch(/font-family:\s*'Material Symbols Outlined'/);
      expect(css).toMatch(/font-family:\s*'Material Symbols Rounded'/);
    },
  );
});
