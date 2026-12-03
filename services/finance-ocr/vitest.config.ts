import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname, '../..'),
        },
    },
    test: {
        environment: 'node',
        include: ['test/**/*.test.ts'],
        clearMocks: true,
        coverage: {
            allowExternal: true,
            reporter: [['lcovonly', { projectRoot: path.resolve(import.meta.dirname, '../..') }]],
        },
    },
});
