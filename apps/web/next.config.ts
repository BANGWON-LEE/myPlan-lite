import type { NextConfig } from 'next'
import withPWAInit from 'next-pwa'
import { fileURLToPath } from 'node:url'

const monorepoRoot = fileURLToPath(new URL('../..', import.meta.url))

const withPWA = withPWAInit({
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
})

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: {},
  outputFileTracingRoot: monorepoRoot,
}

export default withPWA(nextConfig)
