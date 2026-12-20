import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliDecompressSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));

describe('app/layout.tsx - Fonts via next/font', () => {
  const layoutPath = join(__dirname, 'layout.tsx');
  let layoutContent: string;

  beforeAll(() => {
    layoutContent = readFileSync(layoutPath, 'utf-8');
  });

  describe('Self-hosted fonts (localFont)', () => {
    it('should NOT import any font from next/font/google', () => {
      expect(layoutContent).not.toMatch(/next\/font\/google/);
    });

    it('should import localFont from next/font/local', () => {
      expect(layoutContent).toMatch(/import\s+localFont\s+from\s*['"]next\/font\/local['"]/);
    });

    it('should define all six font families with localFont', () => {
      const localFontCalls = layoutContent.match(/localFont\(\{/g);
      expect(localFontCalls).toHaveLength(6);
    });
  });

  describe('Font CSS variables', () => {
    const variables = [
      '--font-sora',
      '--font-storefront-inter',
      '--font-storefront-roboto',
      '--font-roboto-mono',
      '--font-google-sans-flex',
      '--font-storefront-poppins',
    ];

    variables.forEach((variable) => {
      it(`should define variable ${variable}`, () => {
        expect(layoutContent).toMatch(new RegExp(`variable:\\s*['"]${variable}['"]`));
      });
    });
  });

  describe('Font display and fallback', () => {
    it('should set display: swap for all six fonts', () => {
      const swapMatches = layoutContent.match(/display:\s*['"]swap['"]/g);
      expect(swapMatches).toHaveLength(6);
    });

    it('should define fallback fonts', () => {
      expect(layoutContent).toMatch(/fallback:.*system-ui/);
    });
  });

  describe('html className', () => {
    it('should apply all six font variables to html className', () => {
      expect(layoutContent).toMatch(
        /\$\{sora\.variable\}\s+\$\{inter\.variable\}\s+\$\{roboto\.variable\}\s+\$\{roboto_mono\.variable\}\s+\$\{google_sans_flex\.variable\}\s+\$\{poppins\.variable\}/,
      );
    });
  });

  describe('Material Symbols icon font request', () => {
    it('should request only the 400 weight instead of every axis', () => {
      expect(layoutContent).toContain('Material+Symbols+Rounded:wght@400');
    });

    it('should not request the opsz/FILL/GRAD axes that inflate the font', () => {
      expect(layoutContent).not.toMatch(/Material\+Symbols\+Rounded:opsz,wght,FILL,GRAD/);
    });

    it('should keep display=block so ligature names never flash as text', () => {
      expect(layoutContent).toMatch(/Material\+Symbols\+Rounded[^"']*&display=block/);
    });
  });

  describe('tokens.css font token references', () => {
    const tokensPath = join(__dirname, '(main)/home/tokens.css');
    let tokensContent: string;

    beforeAll(() => {
      tokensContent = readFileSync(tokensPath, 'utf-8');
    });

    it('should NOT reference the deprecated --font-inter variable', () => {
      expect(tokensContent).not.toContain('var(--font-inter)');
    });

    it('should reference --font-google-sans-flex for --font-plain', () => {
      expect(tokensContent).toContain('var(--font-google-sans-flex)');
    });
  });

  describe('Google Sans Flex variable font', () => {
    const KNOWN_WOFF2_TAGS = [
      'cmap',
      'head',
      'hhea',
      'hmtx',
      'maxp',
      'name',
      'OS/2',
      'post',
      'cvt ',
      'fpgm',
      'glyf',
      'loca',
      'prep',
      'CFF ',
      'VORG',
      'EBDT',
      'EBLC',
      'gasp',
      'hdmx',
      'kern',
      'LTSH',
      'PCLT',
      'VDMX',
      'vhea',
      'vmtx',
      'BASE',
      'GDEF',
      'GPOS',
      'GSUB',
      'EBSC',
      'JSTF',
      'MATH',
      'CBDT',
      'CBLC',
      'COLR',
      'CPAL',
      'SVG ',
      'sbix',
      'acnt',
      'avar',
      'bdat',
      'bloc',
      'bsln',
      'cvar',
      'fdsc',
      'feat',
      'fmtx',
      'fvar',
      'gvar',
      'hsty',
      'just',
      'lcar',
      'mort',
      'morx',
      'opbd',
      'prop',
      'trak',
      'Zapf',
      'Silf',
      'Glat',
      'Gloc',
      'Feat',
      'Sill',
    ];

    function readBase128(buf: Buffer, start: number): [number, number] {
      let value = 0;
      let pos = start;
      for (let i = 0; i < 5; i++) {
        const byte = buf[pos++];
        value = (value << 7) | (byte & 0x7f);
        if ((byte & 0x80) === 0) return [value >>> 0, pos];
      }
      throw new Error('Invalid WOFF2 base128 value');
    }

    function readAxes(): { tag: string; min: number; def: number; max: number }[] {
      const fontPath = join(__dirname, 'fonts/google-sans-flex.woff2');
      const buf = readFileSync(fontPath);
      const tableCount = buf.readUInt16BE(12);
      let pos = 48;
      const tables: { tag: string; length: number; offset: number }[] = [];
      let dataOffset = 0;
      for (let i = 0; i < tableCount; i++) {
        const flags = buf[pos++];
        const tagIndex = flags & 0x3f;
        const transformVersion = (flags >> 6) & 0x03;
        let tag: string;
        if (tagIndex === 63) {
          tag = buf.toString('ascii', pos, pos + 4);
          pos += 4;
        } else {
          tag = KNOWN_WOFF2_TAGS[tagIndex];
        }
        let originalLength: number;
        [originalLength, pos] = readBase128(buf, pos);
        let transformLength: number | null = null;
        if (tag === 'glyf' || tag === 'loca') {
          if (transformVersion === 0) [transformLength, pos] = readBase128(buf, pos);
        } else if (transformVersion !== 0) {
          [transformLength, pos] = readBase128(buf, pos);
        }
        const length = transformLength ?? originalLength;
        tables.push({ tag, length, offset: dataOffset });
        dataOffset += length;
      }
      const data = brotliDecompressSync(buf.subarray(pos, pos + buf.readUInt32BE(20)));
      const fvar = tables.find((table) => table.tag === 'fvar');
      if (!fvar) return [];
      const base = fvar.offset;
      const axesOffset = base + data.readUInt16BE(base + 4);
      const axisCount = data.readUInt16BE(base + 8);
      const axisSize = data.readUInt16BE(base + 10);
      const axes = [];
      for (let i = 0; i < axisCount; i++) {
        const axis = axesOffset + i * axisSize;
        axes.push({
          tag: data.toString('ascii', axis, axis + 4),
          min: data.readInt32BE(axis + 4) / 65536,
          def: data.readInt32BE(axis + 8) / 65536,
          max: data.readInt32BE(axis + 12) / 65536,
        });
      }
      return axes;
    }

    it('should expose the six variable axes (opsz, wdth, wght, ROND, slnt, SPAC)', () => {
      const axes = readAxes();
      expect(axes.map((axis) => axis.tag).sort()).toEqual([
        'ROND',
        'SPAC',
        'opsz',
        'slnt',
        'wdth',
        'wght',
      ]);
      expect(axes.find((axis) => axis.tag === 'wght')).toMatchObject({ min: 1, max: 1000 });
      expect(axes.find((axis) => axis.tag === 'wdth')).toMatchObject({ min: 25, max: 151 });
      expect(axes.find((axis) => axis.tag === 'opsz')).toMatchObject({ min: 1, max: 144 });
      expect(axes.find((axis) => axis.tag === 'slnt')).toMatchObject({ min: -10, max: 0 });
      expect(axes.find((axis) => axis.tag === 'ROND')).toMatchObject({ min: 0, max: 100 });
      expect(axes.find((axis) => axis.tag === 'SPAC')).toMatchObject({ min: 0, max: 100 });
    });

    it('should declare the variable font width and weight ranges in layout.tsx', () => {
      expect(layoutContent).toContain("weight: '1 1000'");
      expect(layoutContent).toContain("style: 'oblique 0deg 10deg'");
      expect(layoutContent).toContain("prop: 'font-stretch', value: '25% 151%'");
    });
  });
});
