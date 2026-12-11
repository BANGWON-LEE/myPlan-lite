import { defineConfig } from '@apps-in-toss/web-framework/config'
import { loadEnv } from 'vite'

const { VITE_TOSS_APP_NAME } = loadEnv('production', process.cwd())

export default defineConfig({
  appName: VITE_TOSS_APP_NAME || 'my-plan',
  permissions: [
    { name: 'geolocation', access: 'access' },
    { name: 'clipboard', access: 'write' },
  ],
  webBundleDir: 'dist',
})
