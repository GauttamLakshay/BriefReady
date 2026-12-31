import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { include: ['tests/**/*.test.ts', 'src/**/*.test.ts', 'worker/**/*.test.ts'], exclude: ['tests/e2e/**'] } })
