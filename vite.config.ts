import { defineConfig } from 'vitest/config'
import process from 'node:process'
export default defineConfig(({ command }) => ({
  base: process.env.AIRFRAME_BASE || (process.env.GITHUB_ACTIONS && command === 'build' ? '/airframe/' : '/'),
  test: { include: ['tests/**/*.test.ts'] }
}))
