import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

const fromWeb = createRequire(new URL('../web/package.json', import.meta.url))
const web = (path: string) => fileURLToPath(new URL(`../web/${path}`, import.meta.url))
const platform = (path: string) => fileURLToPath(new URL(`./src/platform/${path}`, import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const tailwind = fromWeb('tailwindcss')
  const webTheme = fromWeb('./tailwind.config.js')

  return {
    base: './',
    define: {
      'process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID': JSON.stringify(env.VITE_NAVER_MAP_CLIENT_ID ?? ''),
      'process.env.NEXT_PUBLIC_KAKAO_JS_KEY': JSON.stringify(''),
      'process.env.NEXT_PUBLIC_ROUTE_API_ORIGIN': JSON.stringify((env.VITE_ROUTE_API_ORIGIN ?? '').replace(/\/$/, '')),
    },
    resolve: {
      alias: {
        'next/link': platform('navigation.tsx'),
        'next/navigation': platform('navigation.tsx'),
        'next/script': platform('Script.tsx'),
        'next/dynamic': platform('dynamic.ts'),
        '@': web('src'),
      },
    },
    css: {
      postcss: {
        plugins: [
          tailwind({ ...webTheme, content: [web('src/**/*.{ts,tsx}')] }),
          fromWeb('autoprefixer')(),
        ],
      },
    },
    build: {
      rolldownOptions: {
        onwarn(warning, warn) {
          if (warning.code !== 'MODULE_LEVEL_DIRECTIVE') warn(warning)
        },
      },
    },
    oxc: { jsx: { runtime: 'automatic' } },
    server: {
      proxy: { '/api': 'http://localhost:3000' },
    },
  }
})
