import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { bokunEmbedConfig } from './bokun-embed.js'
import { applyBookingEnvFile } from './load-booking-env.js'

applyBookingEnvFile()

function filled(env: Record<string, string | undefined>) {
  return Object.fromEntries(Object.entries(env).filter(([, value]) => String(value ?? '').trim() !== ''))
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = { ...filled(loadEnv(mode, process.cwd(), '')), ...filled(process.env) }
  const embed = bokunEmbedConfig(env)
  return {
    plugins: [react()],
    define: {
      __BOKUN_EMBED_LOADER_URL__: JSON.stringify(embed.loaderUrl),
      __BOKUN_EMBED_WIDGET_URL__: JSON.stringify(embed.widgetUrl),
    },
    server: { proxy: { '/api/bokun': process.env.BOKUN_PROXY_TARGET || env.BOKUN_PROXY_TARGET || 'http://localhost:3001' } },
  }
})
