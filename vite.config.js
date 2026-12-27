import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: { manifest: true }, // scripts/prerender.mjs reads it to list the files the app needs offline
})
