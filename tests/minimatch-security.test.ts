// @vitest-environment node
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
type Match = (path: string, pattern: string) => boolean;
const minimatch = require('minimatch') as Match & {
    defaults(options: { nocase: boolean }): Match;
    Minimatch: new (pattern: string, options: { optimizationLevel: number; braceExpandMax: number }) => { globParts: string[][] };
};

describe('Patched minimatch dependency', () => {
    it('supports the callable API used by ESLint plugins and named API used by TypeScript ESLint', () => {
        const pluginRequire = createRequire(require.resolve('eslint-plugin-react'));
        const legacyMatch = pluginRequire('minimatch') as typeof minimatch;
        expect(legacyMatch('app/page.tsx', '**/*.{ts,tsx}')).toBe(true);
        expect(legacyMatch('app/page.js', '**/*.{ts,tsx}')).toBe(false);
        expect(legacyMatch.defaults({ nocase: true })('PAGE.TSX', '*.tsx')).toBe(true);

        const adapterRequire = createRequire(pluginRequire.resolve('minimatch'));
        const engineVersion = adapterRequire('minimatch-engine/package.json').version;
        const typescriptRequire = createRequire(require.resolve('@typescript-eslint/typescript-estree'));
        const modernMatch = typescriptRequire('minimatch') as { minimatch: Match };
        expect(engineVersion).toBe('11.0.10');
        expect(typescriptRequire('minimatch/package.json').version).toBe(engineVersion);
        expect(modernMatch.minimatch('app/page.tsx', '**/*.tsx')).toBe(true);
    });

    it('bounds the globstar-parent preprocessing implicated in the advisory', () => {
        const matcher = new minimatch.Minimatch('**/../'.repeat(12) + 'target', {
            optimizationLevel: 2,
            braceExpandMax: 8,
        });
        expect(matcher.globParts.length).toBeLessThanOrEqual(8);
    });
});
